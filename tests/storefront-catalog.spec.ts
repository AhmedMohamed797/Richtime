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
  await expect(page.getByRole("img", { name: /مجموعة عطور/ })).toBeVisible();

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
