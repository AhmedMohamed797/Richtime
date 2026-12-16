import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  readFileSync,
  writeFileSync,
  existsSync,
  realpathSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { join, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import process from "node:process";
import console from "node:console";
const root = realpathSync(join(import.meta.dirname, "../.."));
const cli = join(root, "node_modules/convex/bin/main.js");
const version = "precompiled-2026-11-30-e48d3c8";
const binary = join(
  process.env.LOCALAPPDATA,
  "convex/binaries",
  version,
  "convex-local-backend.exe",
);
assert.ok(existsSync(binary));
const parent = join(root, ".convex");
assert.equal(realpathSync(parent), parent);
const external = realpathSync(tmpdir());
assert.ok(!external.toLowerCase().startsWith(root.toLowerCase()));
const vault = mkdtempSync(join(external, "richtime-drill-"));
const keys = randomBytes(64).toString("hex");
const ports = new Set([3210, 3211, 4173, 5173]);
async function port() {
  const s = createServer();
  await new Promise((ok, fail) =>
    s.once("error", fail).listen(0, "127.0.0.1", ok),
  );
  const p = s.address().port;
  await new Promise((ok) => s.close(ok));
  assert(!ports.has(p));
  ports.add(p);
  return p;
}
function clean(dir, base, prefix) {
  assert.equal(realpathSync(dir), dir);
  assert.equal(dirname(dir), base);
  assert(basename(dir).startsWith(prefix));
  rmSync(dir, { recursive: true, maxRetries: 16, retryDelay: 250 });
}
async function run(role) {
  const dir = mkdtempSync(join(parent, "restore-test-"));
  try {
    for (const name of ["convex", "shared", "convex.json", "package.json"])
      cpSync(join(root, name), join(dir, name), { recursive: true });
    cpSync(join(root, "tests/recovery/probe.js"), join(dir, "convex/drill.js"));
    const nonce = randomUUID(),
      deploymentName = "anonymous-recovery-" + nonce;
    writeFileSync(
      join(dir, "convex/identity.js"),
      'import {internalQuery} from "./_generated/server";export const check=internalQuery({args:{},handler:()=>' +
        JSON.stringify(nonce) +
        "});",
      { flag: "wx" },
    );
    const cloud = await port(),
      site = await port(),
      instanceSecret = randomBytes(32).toString("hex");
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([k]) => !/^(CONVEX|VITE_|CLOUDINARY|AUTH_|RICHTIME_|GOOGLE_)/i.test(k),
      ),
    );
    Object.assign(env, {
      CONVEX_AGENT_MODE: "anonymous",
      CONVEX_DEPLOYMENT: "local:" + deploymentName,
      DRILL_ROLE: role,
      DRILL_NONCE: nonce,
      DRILL_PORT: String(cloud),
      DRILL_VAULT: vault,
      DRILL_KEYS: keys,
      DRILL_DIR: dir,
    });
    function start(cmd, args) {
      const result = spawnSync(cmd, args, {
        cwd: dir,
        env,
        encoding: "utf8",
        windowsHide: true,
        timeout: 150000,
      });
      if (result.status !== 0) {
        const msg = String(result.stderr);
        const hint = msg.match(
          /EPERM|EACCES|ENOENT|ETIMEDOUT|ECONNREFUSED|InvalidConfig|NotAuthorized|MissingEnvironmentVariable|Could not resolve|Typecheck failed|fetch failed|not running|not found|InvalidDeployment|port is already|InvalidEnvironmentVariable|InvalidModule|Error fetching/gi,
        );
        throw Error(
          [
            role,
            args[1],
            result.error?.code ?? result.status,
            ...(hint ?? []),
          ].join(" "),
        );
      }
      return result.stdout;
    }
    const adminKey = start(binary, [
      "keygen",
      "admin-key",
      "--instance-name",
      deploymentName,
      "--instance-secret",
      instanceSecret,
    ]).trim();
    assert(adminKey);
    const state = join(dir, ".convex/local/default");
    mkdirSync(state, { recursive: true });
    writeFileSync(
      join(state, "config.json"),
      JSON.stringify({
        deploymentName,
        backendVersion: version,
        ports: { cloud, site },
        instanceSecret,
        adminKey,
      }),
      { flag: "wx" },
    );
    for (const name of [
      "AUTH_GOOGLE_CLIENT_ID",
      "AUTH_GOOGLE_CLIENT_SECRET",
      "RICHTIME_ADMIN_GOOGLE_SUB",
    ])
      start(process.execPath, [cli, "env", "set", name, "recovery-owner"]);
    start(process.execPath, [
      cli,
      "dev",
      "--once",
      "--local-cloud-port",
      String(cloud),
      "--local-site-port",
      String(site),
      "--local-backend-version",
      version,
      "--tail-logs",
      "disable",
      "--start",
      'node "' + join(root, "tests/recovery/driver.mjs") + '"',
    ]);
    const result = JSON.parse(readFileSync(join(dir, "report.json")));
    console.log(role, result);
    assert(result.ok);
  } finally {
    if (existsSync(join(dir, "stage")))
      console.log("last stage", readFileSync(join(dir, "stage"), "utf8"));
    const list = join(dir, "executors");
    if (existsSync(list))
      for (const row of readFileSync(list, "utf8").trim().split(/\r?\n/)) {
        if (!/^\d+ \d+$/.test(row)) continue;
        const [child, pid] = row.split(" ");
        spawnSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            `
$worker=Get-CimInstance Win32_Process -Filter "ProcessId=${child}"
if($worker.Name -eq 'node.exe' -and $worker.ParentProcessId -eq ${pid} -and $worker.CommandLine -match 'local.cjs.*--ipc-path'){Stop-Process -Id ${child}}
`,
          ],
          { windowsHide: true, stdio: "ignore" },
        );
      }
    clean(dir, parent, "restore-test-");
  }
}
try {
  await run("source");
  await run("target");
  await run("logical");
} finally {
  clean(vault, external, "richtime-drill-");
}
