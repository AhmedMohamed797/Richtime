import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import console from "node:console";
import { randomBytes, randomUUID } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { removeFixture } from "../local-public/cleanup.mjs";
import { application, checkpoint, fingerprint, workload } from "./project.mjs";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const [variant, pair, workloadHash, appHash, detailSlug, ...extra] =
  process.argv.slice(2);
assert.ok(["baseline", "integrated"].includes(variant));
assert.match(pair, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
assert.equal(workloadHash, workload(root), "Harness changed before launch");
const sources = application(root, variant);
assert.equal(
  appHash,
  fingerprint(sources),
  "Application changed before launch",
);
assert.ok(!detailSlug || /^fixture-\d{4}$/.test(detailSlug));
assert.equal(extra.length, 0);
const parent = join(root, ".convex");
mkdirSync(parent, { recursive: true });
assert.equal(
  realpathSync(parent),
  parent,
  "Refusing redirected state directory",
);
// 1.51.2 can fall back to this pre-project-local state. Never reuse it.
assert.ok(
  !existsSync(
    join(
      homedir(),
      ".convex",
      "anonymous-convex-backend-state",
      "anonymous-agent",
    ),
  ),
  "A legacy anonymous deployment would prevent isolation",
);
const nonce = randomUUID();
const resultsFile = join(parent, `catalog-045b-${pair}-${variant}.json`);
assert.ok(!existsSync(resultsFile), "Refusing to overwrite benchmark evidence");
const dir = mkdtempSync(join(parent, "perf-test-"));
let results;
try {
  for (const [name, bytes] of sources) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes, { flag: "wx" });
  }
  for (const [source, target] of [
    ["seed-fixture.mjs", "perfFixture.js"],
    ["sync-fixture.mjs", "perfSync.js"],
    ...(variant === "baseline"
      ? [["compact/baseline-delete.mjs", "baselineFixture.js"]]
      : [
          ["compact/adversary.mjs", "compactAdversary.js"],
          ["integrated-fixture.mjs", "compactFixture.js"],
        ]),
  ]) {
    copyFileSync(
      join(root, "tests", "performance", source),
      join(dir, "convex", target),
      constants.COPYFILE_EXCL,
    );
  }
  writeFileSync(
    join(dir, "convex", "perfIdentity.js"),
    `import {internalQuery} from './_generated/server';export const verify=internalQuery({args:{},handler:()=>${JSON.stringify(nonce)}});`,
    { flag: "wx" },
  );
  const sockets = [];
  const ports = [];
  try {
    for (let i = 0; i < 2; i++) {
      const socket = createServer();
      await new Promise((ok, fail) =>
        socket.once("error", fail).listen(0, "127.0.0.1", ok),
      );
      sockets.push(socket);
      ports.push(String(socket.address().port));
    }
  } finally {
    await Promise.all(
      sockets.map((socket) => new Promise((ok) => socket.close(ok))),
    );
  }
  assert.ok(!ports.some((p) => ["3210", "3211", "33210", "33211"].includes(p)));
  // On first boot the CLI can fetch 'latest' even when given a version for
  // the backend. Generate this run's own native credentials strictly offline.
  const version = "precompiled-2026-11-30-e48d3c8";
  const win = process.platform === "win32";
  const cache = win
    ? process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local")
    : join(homedir(), ".cache");
  const binary = join(
    cache,
    "convex",
    "binaries",
    version,
    `convex-local-backend${win ? ".exe" : ""}`,
  );
  assert.ok(
    existsSync(binary),
    `Benchmark requires cached native release ${version}`,
  );
  const deploymentName = `anonymous-perf-${nonce}`;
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
    "Run-local native key generation failed",
  );
  const stateDir = join(dir, ".convex", "local", "default");
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(
    join(stateDir, "config.json"),
    JSON.stringify({
      deploymentName,
      instanceSecret,
      adminKey: key.stdout.trim(),
      backendVersion: version,
      ports: { cloud: Number(ports[0]), site: Number(ports[1]) },
    }),
    { flag: "wx", mode: 0o600 },
  );
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !/^(?:CONVEX_|VITE_CONVEX_|RICHTIME_PERF_)/i.test(key),
    ),
  );
  Object.assign(env, {
    CONVEX_AGENT_MODE: "anonymous",
    RICHTIME_PERF_DIR: dir,
    RICHTIME_PERF_PORT: ports[0],
    RICHTIME_PERF_SITE: ports[1],
    RICHTIME_PERF_NONCE: nonce,
    RICHTIME_PERF_VARIANT: variant,
    RICHTIME_PERF_PAIR: pair,
    RICHTIME_PERF_HASH: workloadHash,
    ...(detailSlug && { RICHTIME_PERF_DETAIL: detailSlug }),
  });
  // The integrated app requires Auth configuration even for anonymous reads.
  // Target only this arm's disposable local instance.
  if (variant === "integrated") {
    for (const name of ["AUTH_GOOGLE_CLIENT_ID", "AUTH_GOOGLE_CLIENT_SECRET"]) {
      execFileSync(
        process.execPath,
        [
          join(root, "node_modules/convex/bin/main.js"),
          "env",
          "set",
          name,
          "fixture-local",
        ],
        {
          cwd: dir,
          env: { ...env, CONVEX_DEPLOYMENT: `local:${deploymentName}` },
          stdio: "pipe",
        },
      );
    }
  }
  try {
    execFileSync(
      process.execPath,
      [
        join(root, "node_modules", "convex", "bin", "main.js"),
        "dev",
        "--once",
        "--local-cloud-port",
        ports[0],
        "--local-site-port",
        ports[1],
        "--local-backend-version",
        version,
        "--tail-logs",
        "disable",
        "--start",
        "node ../../tests/performance/driver.mjs > driver.log 2>&1",
      ],
      { cwd: dir, env, stdio: "inherit" },
    );
  } catch (error) {
    // Detached Windows CLI shells can otherwise discard the assertion entirely.
    const log = join(dir, "driver.log");
    if (existsSync(log))
      console.error(readFileSync(log, "utf8").slice(0, 6_000));
    throw error;
  }
  results = JSON.parse(readFileSync(join(dir, "result.json"), "utf8"));
  // The native CLI regenerates the API/types for the extra internal fixtures.
  // Every other application byte must still be exactly the selected snapshot.
  for (const [name, bytes] of sources) {
    if (!name.startsWith("convex/_generated/"))
      assert.ok(
        readFileSync(join(dir, name)).equals(bytes),
        `Modified application input: ${name}`,
      );
  }
} finally {
  await removeFixture(dir, parent, "perf-test-");
  console.log("Removed owned temporary deployment:", basename(dir));
}
writeFileSync(
  resultsFile,
  JSON.stringify(
    {
      ...results,
      application: {
        source: variant === "baseline" ? checkpoint : "working application",
        sha256: appHash,
        files: sources.size,
        unchangedNonGeneratedInputs: true,
      },
      temporaryStateRemoved: !existsSync(dir),
    },
    null,
    2,
  ),
  { flag: "wx" },
);
console.log("Performance result:", resultsFile);
