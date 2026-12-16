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
  test(`edits commerce quickly at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/admin/products");
    const row = page.locator('[data-product-id="listing-1"]');
    await expect(row.getByText("خصم 18%", { exact: true })).toBeVisible();
    await expect(row.getByText("مخزون 3", { exact: true })).toBeVisible();

    await row.getByRole("button", { name: "تعديل سريع" }).click();
    const editor = row.getByRole("form", {
      name: "تعديل سريع للأسعار والمخزون",
    });
    await expect(editor.getByLabel("السعر (بالجنيه)")).toHaveValue("12.34");
    await expect(editor.getByLabel("السعر السابق (اختياري)")).toHaveValue(
      "15.00",
    );
    await expect(editor.getByLabel("المخزون")).toHaveValue("3");
    await expect(editor.getByLabel("رابط أمازون (اختياري)")).toHaveValue(
      "https://www.amazon.eg/listing-1",
    );
    await expect(editor.getByLabel("رابط جوميا (اختياري)")).toHaveValue(
      "https://jumia.com.eg/listing-1",
    );
    await expect(editor.getByText("الخصم المحتسب 18%")).toBeVisible();

    await editor.getByLabel("السعر (بالجنيه)").fill("abc");
    await editor.getByRole("button", { name: "حفظ التعديل السريع" }).click();
    await expect(editor.getByRole("alert")).toHaveText(
      "أدخل سعرًا بالجنيه بحد أقصى منزلتين عشريتين.",
    );
    expect(
      await page.evaluate(() => document.body.dataset.commerceCalls ?? "0"),
    ).toBe("0");

    await editor.getByLabel("السعر (بالجنيه)").fill("10.00");
    await editor.getByLabel("السعر السابق (اختياري)").fill("");
    await editor.getByLabel("المخزون").fill("0");
    await editor.getByLabel("رابط أمازون (اختياري)").fill("");
    await editor.getByLabel("رابط جوميا (اختياري)").fill("");
    await editor.getByLabel("ضمن العروض").uncheck();
    await editor.getByRole("button", { name: "حفظ التعديل السريع" }).click();
    await expect(
      editor.getByRole("button", { name: "جارٍ الحفظ..." }),
    ).toBeDisabled();
    await expect(editor.getByRole("status")).toHaveText(
      "تم حفظ التعديل السريع.",
    );
    expect(
      await page.evaluate(() =>
        JSON.parse(document.body.dataset.commerce ?? "{}"),
      ),
    ).toMatchObject({
      expectedUpdatedAt: 10,
      price: 1000,
      oldPrice: null,
      stock: 0,
      isOffer: false,
      amazonUrl: null,
      jumiaUrl: null,
    });
    expect(await page.evaluate(() => document.body.dataset.commerceCalls)).toBe(
      "1",
    );
    await expect(row.getByText("غير متوفر", { exact: true })).toBeVisible();
    await expect(row.locator("[data-discount]")).toHaveCount(0);
    await expect(row.getByText("عرض", { exact: true })).toHaveCount(0);
    await expect(row.getByText(/10\.00/u)).toBeVisible();

    await page.evaluate(() => {
      document.body.dataset.staleCommerce = "1";
    });
    await editor.getByLabel("السعر (بالجنيه)").fill("20.00");
    await editor.getByRole("button", { name: "حفظ التعديل السريع" }).click();
    await expect(editor.getByRole("alert")).toHaveText(
      "تغيّر المنتج من جهة أخرى. راجع أحدث نسخة ثم أعد المحاولة.",
    );
    await editor.getByRole("button", { name: "حفظ التعديل السريع" }).click();
    await expect(editor.getByRole("status")).toHaveText(
      "تم حفظ التعديل السريع.",
    );
    expect(await page.evaluate(() => document.body.dataset.commerceCalls)).toBe(
      "2",
    );
    await expect(row.getByText(/20\.00/u)).toBeVisible();

    await editor.getByRole("button", { name: "إغلاق" }).click();
    await expect(editor).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
