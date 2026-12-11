import { env } from "node:process";
import { defineConfig } from "@playwright/test";

const preview = env.RICHTIME_PREVIEW === "1";
const port = preview ? 4173 : 5173;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 2,
  use: {
    baseURL,
    channel: env.PLAYWRIGHT_CHANNEL || undefined,
    colorScheme: "light",
    reducedMotion: "reduce",
  },
  webServer: {
    command: `npm run ${preview ? "preview" : "dev"} -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !env.CI,
  },
});
