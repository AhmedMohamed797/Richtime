import { expect, test, type Page } from "@playwright/test";

const FAVORITES_KEY = "richtime-favorites";
const FAVORITES_LIMIT = 20;

test.beforeEach(async ({ context }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses a synthetic Vite fixture",
  );
  await context.route("**/res.cloudinary.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#e9dcc9"/></svg>',
    }),
  );
  await context.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/storefront-favorites.tsx";',
    }),
  );
});

function favoriteToggle(page: Page, productId: string) {
  return page.locator(`[data-favorite-id="${productId}"]`);
}

async function storedFavoriteIds(page: Page): Promise<string[]> {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "[]") as string[],
    FAVORITES_KEY,
  );
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`persists favorites, guards navigation and synchronizes components at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    const cardToggle = favoriteToggle(page, "product-1");
    await expect(cardToggle).toBeVisible();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "false");
    await expect(cardToggle).toHaveAccessibleName(
      "إضافة منتج تجريبي 1 إلى المفضلة",
    );

    await cardToggle.click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "true");
    expect(new URL(page.url()).pathname).toBe("/");
    expect(await storedFavoriteIds(page)).toEqual(["product-1"]);

    // The favorite control must not follow the surrounding product link.
    await cardToggle.click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "false");
    expect(await storedFavoriteIds(page)).toEqual([]);
    expect(new URL(page.url()).pathname).toBe("/");

    await cardToggle.click();
    await expect(cardToggle).toHaveAttribute("aria-pressed", "true");

    await page.locator('article[data-product-slug="product-1"] a').click();
    await expect(page).toHaveURL(/\/products\/product-1$/);

    const detailsToggle = favoriteToggle(page, "product-1");
    await expect(detailsToggle).toHaveAttribute("aria-pressed", "true");
    await expect(detailsToggle).toHaveAccessibleName(
      "إزالة منتج تجريبي 1 من المفضلة",
    );
    await expect(detailsToggle).toContainText("إزالة من المفضلة");

    await detailsToggle.press("Space");
    await expect(detailsToggle).toHaveAttribute("aria-pressed", "false");
    expect(await storedFavoriteIds(page)).toEqual([]);

    await page.goBack();
    await expect(favoriteToggle(page, "product-1")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expectNoHorizontalOverflow(page);
  });
}

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`reports the 20 favorites limit in Arabic without eviction at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.evaluate(
      ({ key, limit }) => {
        const filler = Array.from(
          { length: limit - 1 },
          (_, index) => `other-${index + 1}`,
        );
        localStorage.setItem(key, JSON.stringify(["product-1", ...filler]));
      },
      { key: FAVORITES_KEY, limit: FAVORITES_LIMIT },
    );
    await page.reload();

    const first = favoriteToggle(page, "product-1");
    const second = favoriteToggle(page, "product-2");
    await expect(first).toHaveAttribute("aria-pressed", "true");

    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "false");
    expect(await storedFavoriteIds(page)).toHaveLength(FAVORITES_LIMIT - 1);

    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    const full = await storedFavoriteIds(page);
    expect(full).toHaveLength(FAVORITES_LIMIT);

    await second.click();
    await expect(second).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("status")).toContainText("الحد الأقصى");
    await expect(page.getByRole("status")).toHaveAttribute(
      "aria-live",
      "polite",
    );

    const afterLimit = await storedFavoriteIds(page);
    expect(afterLimit).toHaveLength(FAVORITES_LIMIT);
    expect(afterLimit).toEqual(full);
    expect(afterLimit).not.toContain("product-2");
    await expectNoHorizontalOverflow(page);
  });
}

test("handles malformed storage and cross-tab synchronization", async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));

  await page.goto("/");
  await page.evaluate(
    (key) => localStorage.setItem(key, "{not-json"),
    FAVORITES_KEY,
  );
  await page.reload();

  const first = favoriteToggle(page, "product-1");
  await expect(first).toHaveAttribute("aria-pressed", "false");

  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), FAVORITES_KEY),
  ).toBe(JSON.stringify(["product-1"]));

  const other = await page.context().newPage();
  await other.goto("/");
  await expect(favoriteToggle(other, "product-1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await favoriteToggle(other, "product-3").press("Enter");
  await expect(favoriteToggle(page, "product-3")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await other.evaluate(() => localStorage.clear());
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(favoriteToggle(page, "product-3")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByRole("status")).toBeEmpty();

  expect(pageErrors).toEqual([]);
});

test("keeps favorites in memory when storage is unavailable", async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  await page.addInitScript(() => {
    Storage.prototype.getItem = function () {
      throw new Error("storage unavailable");
    };
    Storage.prototype.setItem = function () {
      throw new Error("storage unavailable");
    };
  });

  await page.goto("/");
  const cardToggle = favoriteToggle(page, "product-1");
  await cardToggle.click();
  await expect(cardToggle).toHaveAttribute("aria-pressed", "true");

  await page.locator('article[data-product-slug="product-1"] a').click();
  await expect(page).toHaveURL(/\/products\/product-1$/);
  await expect(favoriteToggle(page, "product-1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  expect(pageErrors).toEqual([]);
});
