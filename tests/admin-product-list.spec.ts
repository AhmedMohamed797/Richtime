import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses a synthetic Vite fixture",
  );
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-product-router.tsx";',
    }),
  );
});

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`lists and filters products at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/admin/products");
    await expect(
      page.getByRole("heading", { name: "المنتجات", exact: true }),
    ).toBeVisible();
    const row = page.locator('[data-product-id="listing-1"]');
    await expect(row).toBeVisible();
    await expect(row.getByText("منتج تجريبي", { exact: true })).toBeVisible();
    await expect(row.getByText("قسم تجريبي", { exact: true })).toBeVisible();
    await expect(row.getByText("مخزون 3", { exact: true })).toBeVisible();
    await expect(row.getByText("منشور", { exact: true })).toBeVisible();
    await expect(row.getByText("عرض", { exact: true })).toBeVisible();
    await page.getByLabel("البحث").fill("غير موجود");
    await expect(
      page.getByText("لا توجد منتجات مطابقة.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "مسح الفلاتر" }).click();
    await expect(page.getByText("منتج تجريبي", { exact: true })).toBeVisible();
    await page.getByLabel("النشر").selectOption("unpublished");
    await expect(
      page.getByText("لا توجد منتجات مطابقة.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "مسح الفلاتر" }).click();
    const main = page.locator("#admin-main");
    await expect(main.getByRole("link", { name: "منتج جديد" })).toBeVisible();
    await expect(main.getByRole("link", { name: "تعديل" })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
