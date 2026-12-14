import { expect, test } from "@playwright/test";

function luminance(hex: string) {
  const digits =
    hex.length === 4
      ? hex
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : hex.slice(1);
  const [r, g, b] = digits.match(/../g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const dark of [false, true])
  for (const width of [320, 1440]) {
    test(`storefront foundation ${width} dark=${dark}`, async ({ page }) => {
      test.skip(process.env.RICHTIME_PREVIEW === "1", "Vite fixture");
      await page.setViewportSize({ width, height: 900 });
      await page.route("**/src/main.tsx*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: 'import "/tests/fixtures/storefront-foundation.tsx";',
        }),
      );
      await page.goto("/");
      await page.evaluate(
        (value) => document.documentElement.classList.toggle("dark", value),
        dark,
      );
      await expect(page.locator("aside button")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const outside = () =>
        page.locator("aside *").evaluateAll((nodes) =>
          nodes.map((node) => {
            const css = getComputedStyle(node);
            return [
              css.color,
              css.backgroundColor,
              css.border,
              css.borderRadius,
              css.boxShadow,
              css.padding,
              css.font,
              css.height,
              css.width,
            ];
          }),
        );
      const before = await outside();
      await page.addStyleTag({ url: "/src/styles/storefront.css?direct" });
      const main = page.locator("main");
      await expect(main).toHaveCSS(
        "background-color",
        dark ? "rgb(33, 33, 33)" : "rgb(243, 244, 246)",
      );
      expect(await outside()).toEqual(before);
      const tokens = await main.evaluate((el) => {
        const css = getComputedStyle(el);
        return Object.fromEntries(
          Array.from(css)
            .filter((k) => k.startsWith("--"))
            .map((k) => [k.slice(2), css.getPropertyValue(k).trim()]),
        );
      });
      const check = (fg: string, bg: string, min = 4.5) => {
        const a = luminance(tokens[fg]),
          b = luminance(tokens[bg]);
        expect(
          (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
          fg + " on " + bg,
        ).toBeGreaterThanOrEqual(min);
      };
      for (const bg of ["background", "card", "shell", "secondary"]) {
        for (const fg of [
          "foreground",
          "muted-foreground",
          "store-link",
          "success",
          "destructive",
          "warning",
        ])
          check(fg, bg);
        for (const fg of ["ring", "input"]) check(fg, bg, 3);
      }
      check("destructive-foreground", "destructive");
      check("accent-foreground", "accent");
      check("store-action", "store-nav");
      if (dark) check("foreground", "accent");
      for (const bg of ["store-action", "store-action-hover"])
        check("primary-foreground", bg);
      expect(luminance(tokens["store-nav"])).toBeLessThan(1.05 / 4.5 - 0.05);
      expect(tokens["store-page"]).toBe(width === 320 ? "1.375rem" : "1.75rem");
      await expect(main).toHaveCSS("direction", "rtl");
      await expect(main).toHaveCSS("font-family", /Cairo/);
      await expect(main.locator("label")).toHaveCSS("gap", "8px");
      await expect(main.locator("input")).toHaveCSS("padding", "8px 12px");
      for (const selector of ["input", "button"]) {
        const box = await main.locator(selector).boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      await expect(main.locator("button")).toHaveCSS(
        "background-color",
        "rgb(242, 198, 109)",
      );
      await expect(main.locator(".store-badge")).toHaveCSS(
        "border-radius",
        "6px",
      );
      await expect(main.locator('[data-state-kind="error"]')).toHaveCSS(
        "border-right-width",
        "4px",
      );
      await expect(main.locator('[data-slot="card"]').first()).toHaveCSS(
        "border-radius",
        "10px",
      );
      await expect(main.locator('[data-slot="skeleton"]').first()).toHaveCSS(
        "animation-name",
        "none",
      );
      await main.locator("input").focus();
      await page.keyboard.press("Shift+Tab");
      await expect(main.locator("button")).toHaveCSS("outline-style", "solid");
      expect(
        await main.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    });
  }
