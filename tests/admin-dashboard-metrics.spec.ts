import { expect, test } from "@playwright/test";

async function loadFixture(
  page: import("@playwright/test").Page,
  scenario: string,
) {
  test.skip(process.env.RICHTIME_PREVIEW === "1", "Uses a Vite source fixture");
  await page.unroute("**/src/main.tsx*");
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-dashboard-router.tsx";',
    }),
  );
  await page.goto(`/admin?fixture=${scenario}`);
}

test("renders exact live dashboard counts, zero values and category visibility", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await loadFixture(page, "ready");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: "نظرة عامة", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("بانتظار الربط")).toHaveCount(0);
  await expect(page.locator('[data-admin-metric="pending"]')).toHaveCount(0);

  await expect(
    page.locator('[data-admin-metric="totalProducts"]'),
  ).toContainText("5");
  await expect(
    page.locator('[data-admin-metric="publishedProducts"]'),
  ).toContainText("4");
  const outOfStock = page.locator('[data-admin-metric="outOfStockProducts"]');
  await expect(outOfStock).toContainText("0");
  await expect(outOfStock.locator("[data-admin-metric-value]")).toHaveAttribute(
    "data-admin-metric-value",
    "0",
  );
  await expect(
    page.locator('[data-admin-metric="activeOffers"]'),
  ).toContainText("2");
  await expect(
    page.locator("[data-admin-metric-value]").first().locator("bdi"),
  ).toHaveAttribute("dir", "ltr");
  await expect(page.locator("body")).not.toContainText(/[٠-٩۰-۹]/);

  const perfumes = page.locator('[data-category-slug="perfumes"]');
  await expect(perfumes).toContainText("عطور");
  await expect(perfumes).toContainText("ظاهر");
  await expect(perfumes).toContainText("5");
  const accessories = page.locator('[data-category-slug="accessories"]');
  await expect(accessories).toContainText("مخفي");
  await expect(accessories).toContainText("0");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("renders the styled admin layout with Cairo and both themes for populated and zero fixtures", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const scenario of ["ready", "zero"] as const) {
    const backgrounds = new Set<string>();
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await loadFixture(page, scenario);
      await expect(page.locator("aside")).toBeVisible();
      await expect(page.locator("[data-admin-metric]")).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      const style = await page.evaluate(() => {
        const body = getComputedStyle(document.body);
        const aside = getComputedStyle(document.querySelector("aside")!);
        const card = getComputedStyle(
          document.querySelector('[data-admin-metric="totalProducts"]')!,
        );
        const value = getComputedStyle(
          document.querySelector("[data-admin-metric-value]")!,
        );
        return {
          fontFamily: body.fontFamily,
          htmlBackground: getComputedStyle(document.documentElement)
            .backgroundColor,
          asideBackground: aside.backgroundColor,
          cardBackground: card.backgroundColor,
          cardRadius: card.borderRadius,
          valueSize: value.fontSize,
          cairo: document.fonts.check('16px "Cairo Variable"'),
          dark: document.documentElement.classList.contains("dark"),
          colorScheme: document.documentElement.style.colorScheme,
        };
      });
      expect(style.fontFamily).toContain("Cairo");
      expect(style.cairo).toBe(true);
      expect(style.htmlBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(style.asideBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(style.cardBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(style.cardRadius).not.toBe("0px");
      expect(style.valueSize).toBe("30px");
      expect(style.dark).toBe(theme === "dark");
      expect(style.colorScheme).toBe(theme);
      backgrounds.add(style.htmlBackground);
    }
    expect(backgrounds.size).toBe(2);
  }
});

test("renders the zero-count catalog fixture without placeholders", async ({
  page,
}) => {
  await loadFixture(page, "zero");
  for (const metric of [
    "totalProducts",
    "publishedProducts",
    "outOfStockProducts",
    "activeOffers",
  ]) {
    const card = page.locator(`[data-admin-metric="${metric}"]`);
    await expect(card.locator("[data-admin-metric-value]")).toHaveAttribute(
      "data-admin-metric-value",
      "0",
    );
    await expect(card).toContainText("0");
  }
  for (const slug of ["perfumes", "accessories"]) {
    const row = page.locator(`[data-category-slug="${slug}"]`);
    await expect(row).toContainText("0");
  }
  await expect(page.locator("body")).not.toContainText(/[٠-٩۰-۹]/);
  await expect(page.getByText("بانتظار الربط")).toHaveCount(0);
});

test("shows loading and stale error states without placeholder counts", async ({
  page,
}) => {
  await loadFixture(page, "loading");
  await expect(page.getByText("جارٍ تحميل المؤشرات...")).toBeVisible();
  await expect(page.getByText("جارٍ تحميل ملخص الأقسام...")).toBeVisible();
  await expect(page.locator("[data-admin-metric-value]")).toHaveCount(0);

  await page.goto("/admin?fixture=stale");
  await expect(page.getByText("المؤشرات غير متاحة")).toBeVisible();
  await expect(page.getByText("ملخص الأقسام غير متاح")).toBeVisible();
  await expect(page.locator("[data-admin-metric-value]")).toHaveCount(0);
  await expect(page.locator('[data-admin-summary="categories"]')).toHaveCount(
    0,
  );
});
