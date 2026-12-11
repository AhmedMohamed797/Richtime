import { expect, test } from "@playwright/test";

test("React receives the local Convex query result", async ({ page }) => {
  await page.goto("/tests/fixtures/backend.html");
  await expect(page.locator("output")).toHaveText("ok");
});
