import { defineConfig } from "@playwright/test";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const { RICHTIME_PUBLIC_DIR: dir, RICHTIME_PUBLIC_WEB: port } = process.env;
if (process.cwd() !== dir || !/^\d+$/.test(port ?? ""))
  throw Error("Run the backend smoke suite from its disposable local runner");
const baseURL = `http://127.0.0.1:${port}`;
const vite = join(
  dirname(fileURLToPath(import.meta.resolve("vite/package.json"))),
  "bin/vite.js",
);
export default defineConfig({
  testDir: "tests",
  testMatch: "**/backend.smoke.ts",
  outputDir: join(dir, "smoke-results"),
  reporter: [["list"], ["json", { outputFile: join(dir, "smoke.json") }]],
  workers: 1,
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  webServer: {
    cwd: join(dir, "smoke-ui"),
    command: `"${process.execPath}" "${vite}" --host 127.0.0.1 --port ${port} --strictPort`,
    url: `${baseURL}/tests/fixtures/backend.html`,
    reuseExistingServer: false,
  },
});
