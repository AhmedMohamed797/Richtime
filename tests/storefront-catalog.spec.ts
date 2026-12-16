import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses a synthetic Vite fixture",
  );
  await page.route("**/res.cloudinary.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#e9dcc9"/></svg>',
    }),
  );
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/storefront-catalog.tsx";',
    }),
  );
});

test("home loading resolves to empty, staggered sparse and populated results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const target of ["empty", "sparse", "ready"]) {
    await page.goto("/?loading");
    const loading = page.locator(".home-loading");
    await expect(loading).toHaveCount(2);
    await expect(loading.first()).toBeVisible();
    await expect(page.getByText("جارٍ تحميل إعدادات الموقع")).toBeVisible();
    if (target === "sparse") {
      await page.getByRole("button", { name: "latest-pending" }).click();
      await expect(page.getByText("لا توجد عروض حاليًا")).toBeVisible();
      await expect(
        page.getByRole("status", { name: "جارٍ تحميل المنتجات" }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: target }).click();
    await expect(loading).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "أحدث المنتجات" }),
    ).toBeVisible();
    if (target === "empty") {
      await expect(page.getByText("لا توجد منتجات منشورة")).toBeVisible();
    } else {
      await expect(
        page.getByLabel("أحدث المنتجات").locator("article"),
      ).toHaveCount(target === "sparse" ? 1 : 4);
    }
  }
});

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`renders homepage and reactive catalog states at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "العروض" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "أحدث المنتجات" }),
    ).toBeVisible();
    await expect(
      page.getByLabel("قائمة العروض").getByText("عطر تجريبي"),
    ).toBeVisible();

    await page.getByRole("button", { name: "empty" }).click();
    await expect(page.getByText("لا توجد عروض حاليًا")).toBeVisible();
    await expect(page.getByText("لا توجد منتجات منشورة")).toBeVisible();

    await page.getByRole("button", { name: "ready" }).click();
    await expect(
      page.getByLabel("قائمة العروض").getByText("عطر تجريبي"),
    ).toBeVisible();

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("renders category detail, offers, not-found and unavailable states", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/categories/perfumes");
  await expect(page.getByRole("heading", { name: "العطور" })).toBeVisible();
  await expect(page.getByText("مجموعة عطور مختارة بعناية")).toBeVisible();
  await expect(page.locator("main header img")).toHaveCount(0);

  await page.getByRole("button", { name: "missing" }).click();
  await expect(page.getByText("الصفحة غير موجودة")).toBeVisible();

  await page.goto("/offers");
  await expect(page.getByRole("heading", { name: "العروض" })).toBeVisible();
  await expect(
    page.getByLabel("قائمة العروض").getByText("عطر تجريبي"),
  ).toBeVisible();

  await page.goto("/?unavailable=1");
  await expect(page.getByText("العروض غير متاحة")).toBeVisible();
  await expect(page.getByText("الكتالوج غير متاح")).toBeVisible();
});

test("renders product gallery, commerce data, links and inquiry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/products/product-1");

  await expect(page.getByRole("heading", { name: "عطر تجريبي" })).toBeVisible();
  await expect(page.getByText("خصم 20%", { exact: true })).toBeVisible();
  await expect(page.getByText("ذهبي، أسود")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "شراء من أمازون" }),
  ).toHaveAttribute("href", "https://www.amazon.eg/dp/test");
  await expect(
    page.getByRole("link", { name: "استفسار واتساب" }),
  ).toHaveAttribute("href", /wa\.me/);

  await page.getByRole("button", { name: "عرض الصورة 2" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("1 / 2")).toBeVisible();

  await page.getByRole("button", { name: "empty" }).click();
  await expect(page.getByText(/غير متوفر/)).toBeVisible();
  await expect(page.getByRole("link", { name: "شراء من أمازون" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "استفسار واتساب" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "missing" }).click();
  await expect(page.getByText("الصفحة غير موجودة")).toBeVisible();

  await page.getByRole("button", { name: "error" }).click();
  await expect(page.getByText("تعذّر تحميل تفاصيل المنتج")).toBeVisible();

  await page.goto("/products/product-1?unavailable=1");
  await expect(page.getByText("المنتج غير متاح")).toBeVisible();
});
