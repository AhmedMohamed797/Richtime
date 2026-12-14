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
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#e9dcc9"/></svg>',
    }),
  );
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/storefront-settings.tsx";',
    }),
  );
});

for (const [width, colorScheme] of [
  [320, "light"],
  [320, "dark"],
  [375, "light"],
  [375, "dark"],
  [768, "light"],
  [768, "dark"],
  [1024, "light"],
  [1024, "dark"],
  [1440, "dark"],
  [360, "dark"],
  [360, "light"],
  [1440, "light"],
] as const) {
  test(`renders reactive settings and footer in ${colorScheme} at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await expect(page.getByText("جارٍ تحميل إعدادات الموقع")).toBeVisible();
    await page.getByRole("button", { name: "ready" }).click();
    await expect(
      page.getByRole("heading", { name: "بانر Richtime التجريبي" }),
    ).toBeVisible();
    await expect(page.getByAltText("صورة بانر تجريبية")).toBeVisible();
    await expect(page.getByRole("link", { name: "واتساب" })).toHaveAttribute(
      "href",
      /wa\.me/,
    );
    await expect(page.getByRole("link", { name: "إنستغرام" })).toHaveAttribute(
      "href",
      "https://example.com/instagram",
    );

    const footer = page.getByRole("contentinfo");
    await expect(footer.locator('a[href^="tel:"]')).toBeVisible();
    await expect(footer.locator('a[href^="mailto:"]')).toBeVisible();
    for (const link of await footer.getByRole("link").all()) {
      const box = (await link.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    expect(
      await footer.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const bannerBox = await page
      .getByRole("heading", { name: "بانر Richtime التجريبي" })
      .locator("xpath=ancestor::section")
      .getByRole("img")
      .boundingBox();
    expect(bannerBox).not.toBeNull();
    expect(bannerBox!.width / bannerBox!.height).toBeCloseTo(16 / 9, 1);

    await page.getByRole("button", { name: "title" }).click();
    await expect(page.locator("#home-title")).toHaveText("عنوان تجريبي");
    await expect(
      page.locator('[aria-labelledby="home-title"] img'),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "image" }).click();
    const media = page.getByAltText("بانر Richtime");
    await expect(media).toBeVisible();
    await expect(media).toHaveCSS("object-fit", "contain");
    const section = page.locator('[aria-labelledby="home-title"]');
    await expect(
      section.getByRole("heading", { level: 1 }),
    ).toHaveAccessibleName("كتالوج Richtime");
    await expect(section.locator("p")).toHaveCount(0);
    const box = (await section.boundingBox())!;
    const picture = (await media.boundingBox())!;
    expect(picture.height).toBeLessThanOrEqual(288);
    expect(Math.abs(box.height - picture.height)).toBeLessThanOrEqual(2.1);
    expect(Math.abs(box.width - picture.width)).toBeLessThanOrEqual(2.1);
    await page.getByRole("button", { name: "empty" }).click();
    await expect(footer.getByRole("link")).toHaveCount(1);
    await expect(page.getByText("تعذّر تحميل بيانات التواصل")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /Richtime/ })).toBeVisible();

    await page.getByRole("button", { name: "error" }).click();
    await expect(page.getByText("تعذّر تحميل البانر")).toBeVisible();
    await expect(page.getByText("تعذّر تحميل بيانات التواصل")).toBeVisible();

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("renders the unavailable-backend fallback", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/?unavailable=1");
  await expect(page.getByText("تعذّر تحميل البانر")).toBeVisible();
  await expect(page.getByText("تعذّر تحميل بيانات التواصل")).toBeVisible();
});
