import { existsSync, realpathSync } from "node:fs";
import { rm } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import process from "node:process";

export function snapshotConvexExecutors() {
  if (process.platform !== "win32") return new Set();
  const script =
    "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine.Contains('local.cjs') -and $_.CommandLine.Contains('--ipc-path') } | ForEach-Object ProcessId";
  const result = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { encoding: "utf8", windowsHide: true, timeout: 10000 },
  );
  return new Set(
    result.status === 0
      ? result.stdout
          .split(/\r?\n/)
          .map((line) => Number(line.trim()))
          .filter((pid) => Number.isInteger(pid))
      : [],
  );
}

export function stopNewConvexExecutors(before) {
  if (process.platform !== "win32" || before.size === 0) return;
  const after = snapshotConvexExecutors();
  const newIds = [...after].filter((pid) => !before.has(pid));
  for (const pid of newIds)
    spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Stop-Process -Id ${pid} -Force -ErrorAction SilentlyContinue`,
      ],
      { windowsHide: true, timeout: 5000 },
    );
}

export function stopFixtureProcesses(dir) {
  if (process.platform !== "win32") return;
  const escaped = dir.replaceAll('"', '""');
  const script = [
    `$dir = "${escaped}"`,
    "$roots = @(",
    "  Get-CimInstance Win32_Process | Where-Object {",
    "    $_.CommandLine -and $_.CommandLine.Contains($dir)",
    "  } | Select-Object -ExpandProperty ProcessId",
    ")",
    "foreach ($pid in $roots) {",
    "  & taskkill.exe /T /PID $pid 2>$null",
    "}",
  ].join("; ");
  spawnSync(
    process.env.ComSpec || "cmd.exe",
    [
      "/d",
      "/s",
      "/c",
      `powershell.exe -NoProfile -NonInteractive -Command "${script.replaceAll('"', '\\"')}"`,
    ],
    {
      windowsHide: true,
      timeout: 10000,
    },
  );
}
import { setTimeout as delay } from "node:timers/promises";

export async function removeFixture(dir, parent, prefix, beforeExecutors) {
  if (
    dirname(dir) !== realpathSync(parent) ||
    realpathSync(dir) !== dir ||
    !basename(dir).startsWith(prefix)
  ) {
    throw Error("Refusing to remove an unexpected fixture path");
  }
  stopFixtureProcesses(dir);
  if (beforeExecutors) stopNewConvexExecutors(beforeExecutors);
  // Windows Defender, Explorer or a Convex watcher may retain a short-lived
  // handle after the CLI process exits. Retry a bounded number of times and
  // surface the last real filesystem error instead of swallowing cleanup.
  let lastError;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      await rm(dir, { recursive: true, force: false, maxRetries: 1 });
      return;
    } catch (error) {
      lastError = error;
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code !== "EBUSY" &&
        error.code !== "EPERM"
      )
        throw error;
      await delay(attempt < 10 ? 250 : 500);
    }
  }
  if (process.platform === "win32") {
    for (let attempt = 0; attempt < 10; attempt++) {
      const result = spawnSync(
        process.env.ComSpec || "cmd.exe",
        ["/d", "/s", "/c", `rmdir /s /q "${dir}"`],
        { encoding: "utf8", windowsHide: true, timeout: 5000 },
      );
      if (result.status === 0) {
        if (!existsSync(dir)) return;
      }
      await delay(500);
    }
  }
  throw lastError ?? new Error("Fixture cleanup timed out");
}
