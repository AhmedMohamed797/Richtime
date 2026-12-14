import { expect, test } from "@playwright/test";

test.beforeEach(async () => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses the isolated owner acceptance fixture",
  );
});

test("owner fixture restores nested product and category routes after refresh", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/tests/owner-acceptance.html#/categories/perfumes");
  await expect(page.getByRole("heading", { name: "برفانات" })).toBeVisible();
  await expect(page.getByText("مجموعة برفانات المختارة بعناية")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "برفانات" })).toBeVisible();

  await page.goto("/tests/owner-acceptance.html#/products/oud-premium");
  await expect(page.getByRole("heading", { name: "عود فاخر" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "شراء من أمازون" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "عود فاخر" })).toBeVisible();
});

test("actual storefront direct category and product routes refresh", async ({
  page,
}) => {
  await page.goto("/categories/perfumes");
  await page.reload();
  await expect(page).toHaveURL(/\/categories\/perfumes$/);

  await page.goto("/products/sample");
  await page.reload();
  await expect(page).toHaveURL(/\/products\/sample$/);
});
