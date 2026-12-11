import { defineConfig } from "@playwright/test";
import frontend from "./playwright.config";

export default defineConfig({
  ...frontend,
  testMatch: "**/backend.smoke.ts",
  use: { ...frontend.use, baseURL: "http://127.0.0.1:5173" },
  webServer: {
    command:
      "npm run dev:frontend -- --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
  },
});
