import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://res.cloudinary.com/**", (route) => route.abort());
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

test("owner journey connects Arabic search, pagination, favorites, related and sharing", async ({
  page,
}) => {
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/owner-acceptance.tsx";',
    }),
  );
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "البحث في الكتالوج" });
  await search.fill("عِطر");
  await search.press("Enter");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(20);
  await page.reload();
  await expect(cards).toHaveCount(20);
  const more = page.getByRole("button", { name: "تحميل المزيد" });
  await more.click();
  await expect(cards).toHaveCount(24);
  await expect(more).toHaveCount(0);
  const hearts = page.locator("[data-favorite-id]");
  for (let i = 0; i < 20; i++) await hearts.nth(i).click();
  await hearts.nth(20).click();
  await expect(page.getByTestId("favorites-status")).toContainText(
    "الحد الأقصى",
  );
  await expect(hearts.nth(20)).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "المفضلة" }).click();
  await page.reload();
  await expect(cards).toHaveCount(20);
  await cards.first().getByRole("link").click();
  await expect(
    page.getByRole("region", { name: "منتجات ذات صلة" }).getByRole("article"),
  ).toHaveCount(4);
  await expect(
    page.getByRole("button", { name: "مشاركة المنتج" }),
  ).toBeEnabled();
  await page.goBack();
  await expect(cards).toHaveCount(20);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "نتائج البحث" }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "المفضلة" })).toBeVisible();
});
