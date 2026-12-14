import { expect, test } from "@playwright/test";
import { formatEgp } from "../src/lib/currency";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses isolated Vite fixtures",
  );
  await page.route("**/res.cloudinary.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#ddd"/></svg>',
    }),
  );
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const [width, columns] of [
    [320, 2],
    [360, 2],
    [375, 2],
    [768, 3],
    [1024, 4],
    [1440, 5],
  ]) {
    test(`listing cards at ${width} in ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(
        "/tests/owner-acceptance.html?listings#/categories/perfumes",
      );
      const cards = page.getByRole("article");
      await expect(cards).toHaveCount(20);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("main header img")).toHaveCount(0);
      await expect(page.locator("main")).toHaveCSS("direction", "rtl");
      const first = cards.first();
      await expect(first.getByRole("heading", { level: 2 })).toContainText(
        "زجاجية تجريبية",
      );
      await expect(first.locator("del")).toContainText(formatEgp(100000));
      await expect(first).toContainText(formatEgp(80000));
      await expect(cards.nth(1)).toContainText(formatEgp(1250));
      await expect(cards.nth(1).getByText("غير متوفر")).toBeVisible();
      await expect(
        cards.nth(2).getByRole("img", { name: "الصورة غير متاحة" }),
      ).toBeVisible();
      await expect(cards.nth(3)).toContainText(formatEgp(123456789));
      const badge = (await first.getByText("خصم 20%").boundingBox())!;
      const heart = first.getByRole("button");
      const target = (await heart.boundingBox())!;
      expect(target.x + target.width).toBeLessThan(badge.x);
      expect(Math.min(target.height, target.width)).toBeGreaterThanOrEqual(44);
      const img = first.locator("img");
      await expect(img).toHaveCSS("object-fit", "contain");
      const image = (await img.boundingBox())!;
      expect(image.height).toBeCloseTo(image.width, 0);
      const boxes = await cards.evaluateAll((nodes) =>
        nodes.map((node) => {
          const r = node.getBoundingClientRect();
          return {
            x: r.x,
            y: r.y,
            height: r.height,
            overflow: node.scrollWidth > node.clientWidth,
          };
        }),
      );
      expect(boxes.filter((box) => box.y === boxes[0].y)).toHaveLength(columns);
      expect(boxes[0].x).toBeGreaterThan(boxes[1].x);
      expect(
        boxes.every(
          (box) => !box.overflow && Math.abs(box.height - boxes[0].height) < 1,
        ),
      ).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await first.getByRole("link").focus();
      await page.keyboard.press("Tab");
      await expect(heart).toBeFocused();
      await page.keyboard.press("Space");
      await expect(heart).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(/categories\/perfumes$/);
      await page.getByRole("link", { name: "المفضلة", exact: true }).click();
      await expect(cards).toHaveCount(1);
      await expect(cards.first().getByRole("button")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page
        .getByRole("navigation", { name: "الأقسام" })
        .getByRole("link", { name: "عروض" })
        .click();
      await expect(cards).toHaveCount(8);
      await expect(first.getByText("خصم 20%")).toBeVisible();
      const search = page.getByRole("searchbox");
      await search.fill("عطر");
      await search.press("Enter");
      await expect(cards).toHaveCount(20);
      await expect(first.getByRole("heading", { level: 2 })).toBeVisible();
      await page.getByRole("button", { name: "تحميل المزيد" }).click();
      await expect(cards).toHaveCount(24);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}
