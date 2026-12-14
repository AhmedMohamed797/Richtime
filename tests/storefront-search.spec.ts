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
      body: 'import "/tests/fixtures/storefront-search.tsx";',
    }),
  );
});

test("renders search with query parameter and results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/search?q=عطر");

  await expect(
    page.getByRole("heading", { name: "نتائج البحث" }),
  ).toBeVisible();
  await expect(
    page.getByLabel(/نتائج البحث عن عطر/).getByText("عطر تجريبي"),
  ).toBeVisible();
  await expect(page.getByText(/عن: "عطر"/)).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(1440);
});

test("renders empty state for no query", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/search");

  await expect(page.getByRole("heading", { name: "البحث" })).toBeVisible();
  await expect(page.getByText("أدخل مصطلح البحث")).toBeVisible();
  await expect(
    page.getByText("اكتب اسم المنتج في مربع البحث أعلى الصفحة للبدء."),
  ).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("renders unavailable backend state", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/search?q=عطر&unavailable=1");

  await expect(page.getByRole("heading", { name: "البحث" })).toBeVisible();
  await expect(page.getByText("الخادم غير متصل")).toBeVisible();
  await expect(
    page.getByText("تعذّر الاتصال بالخادم للبحث عن المنتجات حاليًا."),
  ).toBeVisible();
});

test("renders empty results with no matching products", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/search?q=nonexistent");

  await page.getByRole("button", { name: "empty" }).click();
  await expect(page.getByText("لا توجد نتائج")).toBeVisible();
  await expect(
    page.getByText(/لا توجد منتجات منشورة تتطابق مع هذا المصطلح/),
  ).toBeVisible();
});

test("header search navigates to search page with query", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const searchInput = page.getByLabel("البحث في الكتالوج");
  await expect(searchInput).toBeEditable();
  await searchInput.fill("عطر");
  await expect(page).toHaveURL(/\/$/);
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=.*/);
  await expect(searchInput).toHaveValue("عطر");
  await searchInput.fill("  هدية  ");
  await page.getByRole("button", { name: "بحث", exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === "هدية");
  await page.goBack();
  await expect(searchInput).toHaveValue("عطر");
  await expect(
    page.getByRole("heading", { name: "نتائج البحث" }),
  ).toBeVisible();
});
