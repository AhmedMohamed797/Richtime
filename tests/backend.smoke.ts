import { expect, test } from "@playwright/test";

test("React receives the local Convex query result", async ({ page }) => {
  await page.goto("/tests/fixtures/backend.html");
  await expect(page.locator("output")).toHaveText("ok");
});

test("local backend exposes no catalog administration functions to a storefront client", async ({
  page,
  request,
}) => {
  await page.goto("/tests/fixtures/backend.html");
  await expect(page.locator("output")).toHaveText("ok");
  const backend = await page
    .locator("html")
    .getAttribute("data-backend-origin");
  if (
    !backend ||
    !["127.0.0.1", "localhost", "[::1]"].includes(new URL(backend).hostname)
  )
    throw new Error("Expected local backend");
  for (const name of [
    "saveProduct",
    "saveCategory",
    "deleteCategory",
    "saveSettings",
    "syncCategory",
  ]) {
    const response = await request.post(
      new URL("/api/mutation", backend).href,
      { data: { path: "catalog:" + name, args: {}, format: "json" } },
    );
    expect((await response.json()).errorMessage).toMatch(/public function/i);
  }
});
