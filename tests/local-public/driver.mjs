import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL, URL } from "node:url";
import { parseEnv } from "node:util";
import { ConvexHttpClient } from "convex/browser";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const dir = realpathSync(process.cwd());
const env = process.env;
assert.equal(dirname(dir), join(root, ".convex"));
assert.equal(dir, env.RICHTIME_PUBLIC_DIR);
assert.match(basename(dir), /^public-query-test-[\w-]+$/);
assert.ok(env.RICHTIME_PUBLIC_NONCE);

const path = join(dir, ".convex/local/default/config.json");
assert.equal(realpathSync(path), path);
const config = JSON.parse(readFileSync(path, "utf8"));
const selection = parseEnv(readFileSync(join(dir, ".env.local"), "utf8"));
const origin = `http://127.0.0.1:${config.ports.cloud}`;
assert.equal(config.ports.cloud, Number(env.RICHTIME_PUBLIC_CLOUD));
assert.equal(config.ports.site, Number(env.RICHTIME_PUBLIC_SITE));
assert.equal(config.cloudProjectId, undefined);
assert.ok(config.deploymentName.startsWith("anonymous-") && config.adminKey);
assert.equal(selection.CONVEX_DEPLOYMENT, `anonymous:${config.deploymentName}`);
assert.equal(selection.VITE_CONVEX_URL, origin);
const localFetch = (url, init) => {
  assert.equal(new URL(url).origin, origin);
  return globalThis.fetch(url, { ...init, redirect: "error" });
};
const identity = await localFetch(`${origin}/instance_name`);
assert.ok(identity.ok);
assert.equal(await identity.text(), config.deploymentName);
const admin = new ConvexHttpClient(origin, {
  logger: false,
  fetch: localFetch,
});
admin.setAdminAuth(config.adminKey);
const { internal } = await import(
  pathToFileURL(join(dir, "convex/_generated/api.js")).href
);
const call = async (ref) => {
  try {
    return await admin.function(ref, undefined, {});
  } catch (error) {
    process.stderr.write(
      `Disposable admin function call failed\n${
        error instanceof Error ? (error.stack ?? error.message) : String(error)
      }\n`,
    );
    throw error;
  }
};
assert.equal(
  await call(internal.fixtureIdentity.verify),
  env.RICHTIME_PUBLIC_NONCE,
);
assert.equal(
  await call(internal.probe.empty),
  true,
  "Fixture catalog is not empty",
);

const result = await call(internal.probe.check);
assert.equal(
  result.passed,
  true,
  `Real compact public-query checks failed: ${JSON.stringify(result)}`,
);
let browser;
if (env.RICHTIME_PUBLIC_WEB) {
  cpSync(
    join(dir, "convex/_generated/api.js"),
    join(dir, "smoke-ui/convex/_generated/api.js"),
  );
  // Only pass the selected public origin, never local administrative credentials.
  const childEnv = Object.fromEntries(
    Object.entries(env).filter(
      ([k]) => !/^(?:CONVEX_|VITE_CONVEX_|RICHTIME_PUBLIC_NONCE$)/i.test(k),
    ),
  );
  const smokeRun = spawnSync(
    process.execPath,
    [
      join(root, "node_modules/playwright/cli.js"),
      "test",
      "--config",
      "playwright.backend.config.ts",
    ],
    {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...childEnv, VITE_CONVEX_URL: origin },
    },
  );
  if (smokeRun.stdout) process.stdout.write(smokeRun.stdout);
  if (smokeRun.stderr) process.stderr.write(smokeRun.stderr);
  if (smokeRun.status !== 0) {
    writeFileSync(
      join(dir, "public-check.log"),
      `${smokeRun.stdout ?? ""}${smokeRun.stderr ?? ""}`,
      { encoding: "utf8", flag: "wx" },
    );
  }
  if (smokeRun.status !== 0) {
    throw new Error(
      `Isolated backend Playwright smoke exited with code ${smokeRun.status}`,
    );
  }
  const { stats } = JSON.parse(readFileSync(join(dir, "smoke.json"), "utf8"));
  browser = {
    passed: stats.expected,
    failed: stats.unexpected,
    flaky: stats.flaky,
    skipped: stats.skipped,
  };
  assert.deepEqual(browser, { passed: 2, failed: 0, flaky: 0, skipped: 0 });
}
writeFileSync(
  join(dir, "result.json"),
  JSON.stringify({ ...result, browser }),
  { flag: "wx" },
);
