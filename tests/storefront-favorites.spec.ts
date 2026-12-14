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

async function openFavorites(page: Page, ids: string[], scenario = "") {
  await page.addInitScript(
    ({ key, ids }) => localStorage.setItem(key, JSON.stringify(ids)),
    { key: FAVORITES_KEY, ids },
  );
  await page.goto("/favorites?scenario=" + scenario);
  await expect(
    page.getByRole("heading", { level: 1, name: "المفضلة" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("المفضلة | Richtime");
}

function requests(page: Page) {
  return page.evaluate(
    () => (window as unknown as Window & { requests: string[][] }).requests,
  );
}

test("empty favorites skip product queries", async ({ page }) => {
  await openFavorites(page, []);
  await expect(page.getByText("المفضلة فارغة")).toBeVisible();
  expect(await requests(page)).toEqual([]);
});

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`favorites preserve order and remove only selected entries at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    const ids = [
      "product-3",
      "deleted",
      "product-1",
      "unpublished",
      "hidden-category",
    ];
    await openFavorites(page, ids);
    await expect(page.locator("html")).toHaveCSS("direction", "rtl");
    await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);
    const items = page
      .getByRole("list", { name: "المنتجات المفضلة" })
      .getByRole("listitem");
    await expect(items).toHaveCount(5);
    await expect(items.nth(0)).toContainText("منتج تجريبي 3");
    await expect(items.nth(2)).toContainText("منتج تجريبي 1");
    await expect(
      page.getByRole("heading", { name: "منتج غير متاح" }),
    ).toHaveCount(3);
    expect(await requests(page)).toEqual([ids]);
    expect(await storedFavoriteIds(page)).toEqual(ids);
    await expectNoHorizontalOverflow(page);
    await items.nth(1).getByRole("button").press("Enter");
    await expect(items).toHaveCount(4);
    expect(await storedFavoriteIds(page)).toEqual(
      ids.filter((id) => id !== "deleted"),
    );
    await favoriteToggle(page, "product-3").click();
    await expect(items).toHaveCount(3);
    await favoriteToggle(page, "product-1").click();
    await expect(items).toHaveCount(2);
    await items.first().getByRole("button").click();
    await expect(items).toHaveCount(1);
    await items.first().getByRole("button").click();
    await expect(page.getByText("المفضلة فارغة")).toBeVisible();
    expect(await storedFavoriteIds(page)).toEqual([]);
    expect((await requests(page)).map((ids) => ids.length)).toEqual([
      5, 4, 3, 2, 1,
    ]);
  });
}

test("one bounded subscription while loading", async ({ page }) => {
  const ids = Array.from({ length: 25 }, (_, i) => `product-${i}`);
  await openFavorites(page, ids, "loading");
  await expect(page.getByText("جاري تحميل المفضلة")).toBeAttached();
  expect(await requests(page)).toEqual([ids.slice(0, 20)]);
  expect(await storedFavoriteIds(page)).toEqual(ids);
});

test("offline favorites skip the query and retain IDs", async ({ page }) => {
  await openFavorites(page, ["product-2"], "offline");
  await expect(page.getByText("الخادم غير متصل")).toBeVisible();
  expect(await requests(page)).toEqual([]);
  expect(await storedFavoriteIds(page)).toEqual(["product-2"]);
});

test("query failure supports retry without losing IDs", async ({ page }) => {
  await openFavorites(page, ["product-2"], "error");
  await expect(page.getByText("تعذّر تحميل المفضلة")).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem("retry", "1"));
  await page.getByRole("button", { name: "إعادة المحاولة" }).click();
  await expect(favoriteToggle(page, "product-2")).toBeVisible();
  expect(await storedFavoriteIds(page)).toEqual(["product-2"]);
});

test.describe("related products", () => {
  for (const [width, colorScheme] of [
    [360, "dark"],
    [1440, "light"],
  ] as const) {
    test(`one subscription, favorites and navigation at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/products/product-1?scenario=related");
      const section = page.getByRole("region", { name: "منتجات ذات صلة" });
      const cards = section.getByRole("article");
      await expect(cards).toHaveCount(4);
      await expect(section.getByRole("heading", { level: 3 })).toHaveCount(4);
      await expect(
        section.locator('[data-product-slug="product-1"]'),
      ).toHaveCount(0);
      await expect(section).toHaveCSS("direction", "rtl");
      await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);
      await expectNoHorizontalOverflow(page);
      await favoriteToggle(page, "product-2").press("Space");
      expect(await storedFavoriteIds(page)).toEqual(["product-2"]);
      expect(await requests(page)).toEqual([["product-1"]]);
      await cards.first().getByRole("link").click();
      await expect(page).toHaveURL(/\/products\/product-2$/);
      await expect(
        page.getByText("جاري تحميل المنتجات ذات الصلة"),
      ).toBeAttached();
      await expect(section).toHaveCount(0);
      await expect(favoriteToggle(page, "product-2")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.evaluate(() =>
        window.dispatchEvent(new Event("resolve-related")),
      );
      await expect(cards).toHaveCount(4);
      await expect(
        section.locator('[data-product-slug="product-2"]'),
      ).toHaveCount(0);
      await expect(
        section.locator('[data-product-slug="product-1"]'),
      ).toHaveCount(1);
      expect(await requests(page)).toEqual([["product-1"], ["product-2"]]);
    });
  }

  test("missing product skips related lookup", async ({ page }) => {
    await page.goto("/products/missing?scenario=related");
    await expect(
      page.getByRole("heading", { name: "الصفحة غير موجودة" }),
    ).toBeVisible();
    expect(await requests(page)).toEqual([]);
  });

  test("empty results hide the section", async ({ page }) => {
    await page.goto("/products/product-1");
    await expect(favoriteToggle(page, "product-1")).toBeVisible();
    await expect(page.getByText("منتجات ذات صلة")).toHaveCount(0);
    expect(await requests(page)).toEqual([["product-1"]]);
  });

  test("query error leaves details interactive", async ({ page }) => {
    await page.goto("/products/product-1?scenario=related-error");
    await expect(
      page.getByText("تعذّر تحميل المنتجات ذات الصلة حاليًا."),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "منتج تجريبي 1" }),
    ).toBeVisible();
    await favoriteToggle(page, "product-1").click();
    expect(await storedFavoriteIds(page)).toEqual(["product-1"]);
  });
});
