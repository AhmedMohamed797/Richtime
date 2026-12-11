import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  realpathSync,
} from "node:fs";
import { resolve, join, dirname, basename } from "node:path";
import { execFileSync } from "node:child_process";
import process from "node:process";

// Run the real search engine against a fresh project-local anonymous deployment.
const root = realpathSync(".");
const parent = join(root, ".convex");
mkdirSync(parent, { recursive: true });
const dir = mkdtempSync(join(parent, "public-query-test-"));
try {
  for (const name of ["convex", "shared", "convex.json", "package.json"])
    cpSync(join(root, name), join(dir, name), { recursive: true });
  mkdirSync(join(dir, "tests", "fixtures"), { recursive: true });
  cpSync(
    join(root, "tests/fixtures/public-catalog.ts"),
    join(dir, "tests/fixtures/public-catalog.ts"),
  );
  cpSync(
    join(root, "tests/local-public/check.mjs"),
    join(dir, "convex", "probe.js"),
  );
  writeFileSync(
    join(dir, "convex", "testFixture.ts"),
    'import {internalMutation} from "./_generated/server";\nimport {seedFixture} from "../tests/fixtures/public-catalog";\nexport const seed=internalMutation({args:{},handler:seedFixture});\n',
  );
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (key.startsWith("CONVEX_") || key.startsWith("VITE_CONVEX_"))
      delete env[key];
  env.CONVEX_AGENT_MODE = "anonymous";
  env.RICHTIME_TEST_CLI = resolve("node_modules/convex/bin/main.js");
  const output = execFileSync(
    process.execPath,
    [
      env.RICHTIME_TEST_CLI,
      "dev",
      "--once",
      "--local-cloud-port",
      "33210",
      "--local-site-port",
      "33211",
      "--run",
      "probe:check",
    ],
    { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  process.stdout.write(output);
  if (!JSON.parse(output).passed)
    throw Error("Real public-query checks failed");
} finally {
  cleanFixture();
}
function cleanFixture() {
  if (
    dirname(realpathSync(dir)) !== realpathSync(parent) ||
    !basename(dir).startsWith("public-query-test-")
  )
    throw Error("Unexpected fixture path");
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
