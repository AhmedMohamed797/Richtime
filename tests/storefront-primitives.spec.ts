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
      body: 'import "/tests/fixtures/storefront-primitives.tsx";',
    }),
  );
});

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`renders ProductCard, ProductImage aspect ratios, and pagination states at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await expect(page).toHaveTitle("مكونات المتجر | Richtime");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      "اختبار مكونات المرحلة 08.1",
    );

    const noIntrinsicImg = page
      .getByTestId("aspect-without-intrinsic")
      .locator("img");
    await expect(noIntrinsicImg).toBeVisible();
    await expect(noIntrinsicImg).not.toHaveAttribute("width", /.+/);
    await expect(noIntrinsicImg).not.toHaveAttribute("height", /.+/);
    const noIntrinsicBox = await page
      .getByTestId("aspect-without-intrinsic")
      .locator("[data-image-status]")
      .boundingBox();
    expect(noIntrinsicBox).not.toBeNull();
    expect(noIntrinsicBox!.width / noIntrinsicBox!.height).toBeCloseTo(
      16 / 9,
      1,
    );

    const intrinsicImg = page
      .getByTestId("aspect-with-intrinsic")
      .locator("img");
    await expect(intrinsicImg).toHaveAttribute("width", "800");
    await expect(intrinsicImg).toHaveAttribute("height", "600");

    const singleCard = page
      .getByLabel("بطاقة مفردة")
      .locator('[data-product-slug="product-1"]');
    await expect(singleCard.getByText("عرض", { exact: true })).toHaveCount(0);
    await expect(
      singleCard.getByText("خصم 20%", { exact: true }),
    ).toBeVisible();
    await expect(singleCard.getByText("متوفر", { exact: true })).toBeVisible();
    await expect(singleCard.getByRole("link")).toHaveAttribute(
      "href",
      "/products/product-1",
    );

    const grid = page.getByLabel("قائمة المنتجات");
    await expect(grid.locator("article")).toHaveCount(20);
    await expect(
      grid.locator('[data-product-slug="product-2"]').getByText("غير متوفر"),
    ).toBeVisible();

    const loadMoreBtn = page.getByRole("button", { name: "تحميل المزيد" });
    await loadMoreBtn.click();
    await expect(grid.locator("article")).toHaveCount(22);
    await expect(loadMoreBtn).toHaveCount(0);

    const pages = await page.evaluate(
      () =>
        (
          window as unknown as {
            __requestedPages: Array<{
              cursor: string | null;
              numItems: number;
            }>;
          }
        ).__requestedPages,
    );
    expect(pages).toEqual([
      { cursor: null, numItems: 20 },
      { cursor: "page-2", numItems: 20 },
    ]);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("handles empty non-final pages, invalid cursors, errors, and unavailable backend", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: "empty-non-final" }).click();
  await expect(
    page.getByText("لم تظهر منتجات في هذه الدفعة", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "تحميل المزيد" }).click();
  await expect(
    page.getByLabel("قائمة المنتجات").getByText("منتج في الدفعة الثانية"),
  ).toBeVisible();

  await page.getByRole("button", { name: "invalid-cursor-recover" }).click();
  await page.getByRole("button", { name: "تحميل المزيد" }).click();
  await expect(
    page.getByLabel("قائمة المنتجات").getByText("منتج بعد الاستعادة"),
  ).toBeVisible();

  await page.getByRole("button", { name: "invalid-cursor-twice" }).click();
  await expect(
    page.getByText("تعذّر تحميل المنتجات", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() =>
    (
      window as unknown as { __resolveInvalidCursorTwice: () => void }
    ).__resolveInvalidCursorTwice(),
  );
  await page.getByRole("button", { name: "إعادة المحاولة" }).click();
  await expect(
    page.getByLabel("قائمة المنتجات").getByText("منتج بعد إعادة المحاولة"),
  ).toBeVisible();

  await page.getByRole("button", { name: "error" }).click();
  await expect(
    page.getByText("تعذّر تحميل المنتجات", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "unavailable" }).click();
  await expect(
    page.getByText("الخادم غير متصل", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "slow-load-more" }).click();
  const loadMoreBtn = page.getByRole("button", { name: "تحميل المزيد" });
  await loadMoreBtn.click();
  const loadingBtn = page.getByRole("button", { name: "جارٍ تحميل المزيد..." });
  await expect(loadingBtn).toBeDisabled();
  await expect(
    page.getByLabel("قائمة المنتجات").locator("article"),
  ).toHaveCount(22);
  const pages = await page.evaluate(
    () =>
      (
        window as unknown as {
          __requestedPages: Array<{ cursor: string | null; numItems: number }>;
        }
      ).__requestedPages,
  );
  expect(pages).toEqual([
    { cursor: null, numItems: 20 },
    { cursor: "page-2", numItems: 20 },
  ]);
});
