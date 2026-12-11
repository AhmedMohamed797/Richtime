import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { removeFixture } from "../local-public/cleanup.mjs";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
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
const dir = mkdtempSync(join(parent, "perf-test-"));
const nonce = randomUUID();
const resultsFile = join(parent, `performance-results-${nonce}.json`);
let results;
try {
  for (const name of ["convex", "shared", "convex.json", "package.json"]) {
    cpSync(join(root, name), join(dir, name), { recursive: true });
  }
  for (const [source, target] of [
    ["seed-fixture.mjs", "perfFixture.js"],
    ["sync-fixture.mjs", "perfSync.js"],
  ]) {
    cpSync(
      join(root, "tests", "performance", source),
      join(dir, "convex", target),
    );
  }
  writeFileSync(
    join(dir, "convex", "perfIdentity.js"),
    `import {internalQuery} from './_generated/server';export const verify=internalQuery({args:{},handler:()=>${JSON.stringify(nonce)}});`,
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
  });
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
      "--tail-logs",
      "disable",
      "--start",
      "node ../../tests/performance/driver.mjs",
    ],
    { cwd: dir, env, stdio: "inherit" },
  );
  results = JSON.parse(readFileSync(join(dir, "result.json"), "utf8"));
} finally {
  await removeFixture(dir, parent, "perf-test-");
  console.log("Removed owned temporary deployment:", basename(dir));
}
writeFileSync(
  resultsFile,
  JSON.stringify(
    { ...results, temporaryStateRemoved: !existsSync(dir) },
    null,
    2,
  ),
  { flag: "wx" },
);
console.log("Performance result:", resultsFile);
