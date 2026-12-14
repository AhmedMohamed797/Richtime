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
  test("creates and edits a draft at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/admin/products/new");
    await expect(
      page.getByRole("heading", { name: "منتج جديد" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);
    await expect(page.locator("form")).toHaveAttribute("dir", "rtl");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const save = page.getByRole("button", { name: "حفظ المسودة" });
    await save.click();
    await expect(page.getByRole("alert")).toContainText("اختر قسمًا");
    await page.getByLabel("القسم", { exact: true }).selectOption("fixture");
    await page.getByLabel("اسم المنتج").fill("  منتج تجريبي  ");
    await page.getByLabel("الوصف", { exact: true }).fill("وصف تجريبي");
    const price = page.getByLabel("السعر الحالي", { exact: false }).first();
    await price.fill("١٢٫٣٤");
    await page.locator("#oldPrice").fill("10");
    await save.click();
    await expect(page.getByRole("alert")).toContainText("أكبر");
    await page.locator("#oldPrice").fill("20");
    await page.locator("#stock").fill("٣");
    await page.locator("#colors").fill("أزرق\nأسود\nأزرق");
    await page.getByRole("checkbox").check();
    await page.locator("#amazonUrl").fill("https://amazon.eg.invalid/");
    await save.click();
    await expect(page.getByRole("alert")).toContainText("amazon.eg");
    await page.locator("#amazonUrl").fill("https://amazon.eg/fixture");
    await page.locator("#jumiaUrl").fill("https://www.jumia.com.eg/fixture");
    await page.locator("#slug").fill("taken");
    await save.click();
    await expect(page.getByRole("alert")).toContainText("مستخدم");
    await page.locator("#slug").fill("");
    await page.locator("form").evaluate((form: HTMLFormElement) => {
      form.requestSubmit();
      form.requestSubmit();
    });
    await expect(page).toHaveURL(/products\/synthetic\/edit$/);
    await expect(page.getByText("تم حفظ المسودة.")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-saves", "2");
    const payload = await page.evaluate(() =>
      JSON.parse(document.body.dataset.payload!),
    );
    expect(payload).toEqual({
      data: {
        categoryId: "fixture",
        name: "منتج تجريبي",
        description: "وصف تجريبي",
        price: 1234,
        oldPrice: 2000,
        stock: 3,
        colors: ["أزرق", "أسود"],
        isOffer: true,
        amazonUrl: "https://amazon.eg/fixture",
        jumiaUrl: "https://www.jumia.com.eg/fixture",
      },
    });
    await expect(page.locator("#price")).toHaveValue("12.34");
    await page.locator("#price").fill("0.29");
    await page.getByRole("button", { name: "حفظ التغييرات" }).click();
    await expect(page.getByText("تم حفظ التغييرات.")).toBeVisible();
    expect(
      await page.evaluate(() => JSON.parse(document.body.dataset.payload!)),
    ).toMatchObject({
      id: "synthetic",
      expectedUpdatedAt: 2,
      data: { price: 29 },
    });
    await page.locator("#name").fill("تعديل محلي");
    await page.evaluate(() =>
      window.dispatchEvent(new Event("fixture:change")),
    );
    await expect(page.locator("#name")).toHaveValue("تعديل محلي");
    await expect(
      page.getByRole("button", { name: "حفظ التغييرات" }),
    ).toBeDisabled();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "تحميل أحدث نسخة" }).click();
    await expect(page.locator("#name")).toHaveValue("تعديل آخر");
  });
}

test("guards dirty navigation and logout", async ({ page }) => {
  await page.goto("/admin/products/new");
  await page.locator("#name").fill("تعديل غير محفوظ");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(page.locator("body")).not.toHaveAttribute("data-logout", "yes");
  const link = page.getByRole("link", { name: "المنتجات", exact: true });
  page.once("dialog", (dialog) => dialog.dismiss());
  await link.click();
  await expect(page.locator("#name")).toHaveValue("تعديل غير محفوظ");
  page.once("dialog", (dialog) => dialog.accept());
  await link.click();
  await expect(page).toHaveURL(/admin\/products$/);
});

test("preserves edits on browser back and warns before reload", async ({
  page,
}) => {
  await page.goto("/admin");
  await page
    .getByRole("link", { name: "منتج جديد", exact: true })
    .first()
    .click();
  await page.locator("#name").fill("تعديل غير محفوظ");
  expect(
    await page.evaluate(
      () =>
        !window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
    ),
  ).toBe(true);
  const dialog = page.waitForEvent("dialog").then((d) => d.dismiss());
  await page.evaluate(() => window.history.back());
  await dialog;
  await expect(page.locator("#name")).toHaveValue("تعديل غير محفوظ");
  await expect(page).toHaveURL(/products\/new$/);
});

test("handles a missing product without presenting a blank create form", async ({
  page,
}) => {
  await page.goto("/admin/products/absent/edit");
  await expect(page.getByRole("alert")).toContainText("المنتج غير موجود");
  await expect(page.locator("form")).toHaveCount(0);
});

test("keeps products navigation active on the edit route", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/products/listing-1/edit");
  await expect(
    page.getByRole("heading", { name: "تعديل المنتج" }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "تنقل الإدارة" });
  await expect(nav.getByRole("link", { name: "المنتجات" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    nav.getByRole("link", { name: "منتج جديد" }),
  ).not.toHaveAttribute("aria-current", "page");
  await expect(
    page.locator("header").getByText("المنتجات", { exact: true }),
  ).toBeVisible();
});
