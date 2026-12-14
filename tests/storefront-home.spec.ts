import { expect, test } from "@playwright/test";

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [320, 360, 375, 768, 1024, 1440]) {
    test(`populated homepage at ${width} in ${colorScheme}`, async ({
      page,
    }) => {
      test.skip(process.env.RICHTIME_PREVIEW === "1", "Isolated Vite fixture");
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.route("**/res.cloudinary.com/**", (route) =>
        route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#e9dcc9"/></svg>',
        }),
      );
      await page.goto("/tests/owner-acceptance.html#/");
      const banner = page.locator('[aria-labelledby="home-title"]');
      const image = banner.getByRole("img");
      await expect(image).toHaveAttribute("alt", "بانر الرئيسي لعرض المنتجات");
      await expect(image).toHaveCSS("object-fit", "contain");
      await expect(image).toHaveAttribute("fetchpriority", "high");
      await expect(banner).toHaveCSS("direction", "rtl");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      if (width < 1024) {
        const navigation = page.getByRole("navigation", { name: "الأقسام" });
        const cells = await navigation
          .getByRole("link")
          .evaluateAll((nodes) =>
            nodes.map((node) => node.getBoundingClientRect().toJSON()),
          );
        expect(cells).toHaveLength(7);
        expect((await navigation.boundingBox())!.height).toBeLessThanOrEqual(
          width === 320 ? 128 : 102,
        );
        for (const [index, cell] of cells.entries()) {
          expect(cell.height).toBeGreaterThanOrEqual(44);
          expect(cell.x).toBe(cells[index % 4].x);
        }
      }
      const box = (await image.boundingBox())!;
      expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
      expect(box.height).toBeLessThanOrEqual(252);
      const title = (await banner.getByRole("heading").boundingBox())!;
      if (width < 640)
        expect(title.y + title.height).toBeLessThanOrEqual(box.y);
      else expect(title.x).toBeGreaterThanOrEqual(box.x + box.width);
      const offers = page.locator('[aria-labelledby="offers-title"]');
      const latest = page.locator('[aria-labelledby="products-title"]');
      await expect(offers.getByRole("article")).toHaveCount(8);
      await expect(latest.getByRole("article")).toHaveCount(20);
      await expect(offers.getByRole("heading", { level: 2 })).toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (width === 375) {
        await latest.getByRole("button", { name: "تحميل المزيد" }).click();
        await expect(latest.getByRole("article")).toHaveCount(28);
        await expect(offers.getByRole("article")).toHaveCount(8);
        const all = offers.getByRole("link", { name: "كل العروض" });
        await page
          .getByRole("navigation", { name: "الأقسام" })
          .getByRole("link")
          .last()
          .focus();
        await page.keyboard.press("Tab");
        await expect(all).toBeFocused();
        await expect(all).toHaveCSS("outline-style", "solid");
        await all.press("Enter");
        await expect(page).toHaveURL(/#\/offers$/);
        await expect(banner).toHaveCount(0);
      }
    });
  }
}
