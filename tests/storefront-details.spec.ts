import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses an isolated Vite fixture",
  );
  await page.route("**/res.cloudinary.com/**", (route) => {
    const landscape = route.request().url().includes("preview-2");
    return route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${landscape ? 800 : 400}" height="${landscape ? 400 : 800}"><rect width="100%" height="100%" fill="#e9dcc9"/></svg>`,
    });
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [320, 360, 375, 768, 1024, 1440]) {
    test(`detail layout and gallery at ${width} in ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/tests/owner-acceptance.html#/products/oud-premium");
      const gallery = page.getByRole("region", { name: "معرض صور المنتج" });
      const info = page.getByRole("region", { name: "بيانات المنتج" });
      const actions = page.getByRole("region", { name: "خيارات المنتج" });
      await expect(info.getByRole("heading", { level: 1 })).toHaveText(
        "عود فاخر",
      );
      await expect(info.getByText("خصم 15%")).toBeVisible();
      await expect(info.locator("del")).toBeVisible();
      await expect(info).toContainText("المتبقي: 8");
      await expect(gallery).toHaveCSS("direction", "rtl");
      await expect(gallery.locator("img")).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready);
      for (const image of await gallery.locator("img").all())
        await expect(image).toHaveCSS("object-fit", "contain");
      const g = (await gallery.boundingBox())!,
        i = (await info.boundingBox())!,
        a = (await actions.boundingBox())!;
      if (width < 768) {
        expect(g.y + g.height).toBeLessThanOrEqual(i.y);
        expect(i.y + i.height).toBeLessThanOrEqual(a.y);
      } else {
        expect(g.x).toBeGreaterThanOrEqual(i.x + i.width);
        if (width >= 1024) expect(i.x).toBeGreaterThanOrEqual(a.x + a.width);
        else expect(i.y + i.height).toBeLessThanOrEqual(a.y);
      }
      for (const item of await page
        .locator("main section")
        .first()
        .getByRole("button")
        .all()) {
        const box = (await item.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
      const next = gallery.getByRole("button", { name: "الصورة التالية" });
      await next.press("Enter");
      await expect(gallery.getByRole("status")).toHaveText("2 / 2");
      await expect(gallery.getByRole("img", { name: /جانبي/ })).toBeVisible();
      const second = gallery.getByRole("button", { name: "عرض الصورة 2" });
      await expect(second).toHaveAttribute("aria-current", "true");
      await next.press("ArrowRight");
      await expect(gallery.getByRole("status")).toHaveText("1 / 2");
      await next.press("ArrowLeft");
      await expect(second).toHaveAttribute("aria-current", "true");
      await gallery.getByRole("button", { name: "الصورة السابقة" }).click();
      await expect(gallery.getByRole("status")).toHaveText("1 / 2");
      for (const link of await actions.getByRole("link").all()) {
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "noreferrer");
      }
      await expect(actions.getByRole("link")).toHaveCount(3);
      for (const item of await actions.locator("button,a").all()) {
        const box = (await item.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
      const favorite = actions.getByRole("button", { name: /إضافة/ });
      await favorite.press("Space");
      await expect(
        actions.getByRole("button", { name: /إزالة/ }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        page
          .getByRole("region", { name: "منتجات ذات صلة" })
          .getByRole("article"),
      ).toHaveCount(4);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.goto("/tests/owner-acceptance.html#/products/learning-toy");
      await expect(info).toContainText("غير متوفر");
      await expect(actions.getByRole("link", { name: /شراء/ })).toHaveCount(0);
      await expect(
        actions.getByRole("link", { name: "استفسار واتساب" }),
      ).toBeVisible();
    });
  }
}
