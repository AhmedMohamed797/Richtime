import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { removeFixture, snapshotConvexExecutors } from "./cleanup.mjs";

const args = process.argv.slice(2);
assert.ok(!args.length || (args.length === 1 && args[0] === "--backend-smoke"));
const smoke = args.length === 1;
const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const parent = join(root, ".convex");
mkdirSync(parent, { recursive: true });
assert.equal(
  realpathSync(parent),
  parent,
  "Refusing a redirected fixture root",
);
assert.ok(
  !existsSync(
    join(homedir(), ".convex/anonymous-convex-backend-state/anonymous-agent"),
  ),
  "Legacy shared anonymous state prevents isolation",
);
const dir = mkdtempSync(join(parent, "public-query-test-"));
let beforeExecutors = snapshotConvexExecutors();
try {
  const inputs = [
    "convex",
    "shared",
    "convex.json",
    "package.json",
    "tests/fixtures/public-catalog.ts",
  ];
  if (smoke) {
    inputs.push("tests/backend.smoke.ts", "playwright.backend.config.ts");
    // Vite serves a sibling of the native state, never a root containing its
    // private config. Its optimizer and Playwright's results are run-local too.
    const ui = join(dir, "smoke-ui");
    mkdirSync(join(ui, "node_modules"), { recursive: true });
    for (const name of [
      "package.json",
      "tsconfig.json",
      "vite.config.ts",
      "src/providers/backend-provider.tsx",
      "tests/fixtures/backend.html",
      "tests/fixtures/backend.tsx",
    ])
      cpSync(join(root, name), join(ui, name));
  }
  for (const name of inputs)
    cpSync(join(root, name), join(dir, name), { recursive: true });
  cpSync(
    join(root, "tests/local-public/check.mjs"),
    join(dir, "convex", "probe.js"),
  );
  const nonce = randomUUID();
  writeFileSync(
    join(dir, "convex", "fixtureIdentity.js"),
    `import {internalQuery} from './_generated/server';export const verify=internalQuery({args:{},handler:()=>${JSON.stringify(nonce)}});`,
    { flag: "wx" },
  );
  const sockets = [],
    ports = [];
  try {
    for (let i = 0; i < (smoke ? 3 : 2); i++) {
      const socket = createServer();
      await new Promise((ok, fail) =>
        socket.once("error", fail).listen(0, "127.0.0.1", ok),
      );
      sockets.push(socket);
      ports.push(String(socket.address().port));
    }
  } finally {
    await Promise.all(sockets.map((s) => new Promise((ok) => s.close(ok))));
  }
  assert.ok(!ports.some((p) => ["3210", "3211", "5173", "4173"].includes(p)));
  const version = "precompiled-2026-11-30-e48d3c8";
  const windows = process.platform === "win32";
  const cache = windows
    ? process.env.LOCALAPPDATA || join(homedir(), "AppData/Local")
    : join(homedir(), ".cache");
  const binary = join(
    cache,
    "convex/binaries",
    version,
    `convex-local-backend${windows ? ".exe" : ""}`,
  );
  const pinned = existsSync(binary);
  if (pinned) {
    // CLI 1.51.2 looks up the latest *keygen* even with --local-backend-version
    // on first boot. Use the reviewed cached binary to initialize only this run.
    const deploymentName = `anonymous-public-${nonce}`;
    const instanceSecret = randomBytes(32).toString("hex");
    const key = spawnSync(
      binary,
      [
        "keygen",
        "admin-key",
        "--instance-name",
        deploymentName,
        "--instance-secret",
        instanceSecret,
      ],
      { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    assert.ok(
      key.status === 0 && key.stdout.trim(),
      "Cached native keygen failed",
    );
    const state = join(dir, ".convex/local/default");
    mkdirSync(state, { recursive: true });
    writeFileSync(
      join(state, "config.json"),
      JSON.stringify({
        deploymentName,
        backendVersion: version,
        ports: { cloud: Number(ports[0]), site: Number(ports[1]) },
        instanceSecret,
        adminKey: key.stdout.trim(),
      }),
      { flag: "wx", mode: 0o600 },
    );
    for (const [name, value] of [
      ["AUTH_GOOGLE_CLIENT_ID", "fixture-local-client-id"],
      ["AUTH_GOOGLE_CLIENT_SECRET", "fixture-local-client-secret"],
    ]) {
      execFileSync(
        process.execPath,
        [
          join(root, "node_modules/convex/bin/main.js"),
          "env",
          "set",
          name,
          value,
        ],
        {
          cwd: dir,
          env: {
            ...process.env,
            CONVEX_AGENT_MODE: "anonymous",
            CONVEX_DEPLOYMENT: `local:${deploymentName}`,
          },
          stdio: "pipe",
        },
      );
    }
  }
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([k]) => !/^(?:CONVEX_|VITE_CONVEX_|RICHTIME_PUBLIC_)/i.test(k),
    ),
  );
  Object.assign(env, {
    CONVEX_AGENT_MODE: "anonymous",
    RICHTIME_PUBLIC_DIR: dir,
    RICHTIME_PUBLIC_CLOUD: ports[0],
    RICHTIME_PUBLIC_SITE: ports[1],
    RICHTIME_PUBLIC_NONCE: nonce,
    ...(smoke && { RICHTIME_PUBLIC_WEB: ports[2] }),
  });
  try {
    execFileSync(
      process.execPath,
      [
        join(root, "node_modules/convex/bin/main.js"),
        "dev",
        "--once",
        "--local-cloud-port",
        ports[0],
        "--local-site-port",
        ports[1],
        ...(pinned ? ["--local-backend-version", version] : []),
        "--tail-logs",
        "disable",
        "--start",
        `node "${join(root, "tests", "local-public", "driver.mjs")}"`,
      ],
      { cwd: dir, env, stdio: "inherit" },
    );
  } catch (error) {
    // The CLI starts a detached shell on Windows; its stderr may be invisible.
    const log = join(dir, "public-check.log");
    if (existsSync(log)) process.stderr.write(readFileSync(log, "utf8"));
    throw error;
  }
  const report = JSON.parse(readFileSync(join(dir, "result.json"), "utf8"));
  assert.equal(
    report.passed,
    true,
    "Disposable compact public checks did not finish",
  );
  process.stdout.write(JSON.stringify(report) + "\n");
} finally {
  await removeFixture(dir, parent, "public-query-test-", beforeExecutors);
}
