import { expect, test } from "@playwright/test";

const cases = [
  ["native", "تمت مشاركة المنتج.", true, false],
  ["clipboard", "تم نسخ رابط المنتج.", false, true],
  ["cannot-share", "تم نسخ رابط المنتج.", false, true],
  ["cancel", "تم إلغاء المشاركة.", true, false],
  ["denied", "تم نسخ رابط المنتج.", true, true],
  ["blocked", "انسخ الرابط يدويًا", true, true],
  ["unsupported", "انسخ الرابط يدويًا", false, false],
] as const;

for (const [mode, message, shared, copied] of cases) {
  test(`product sharing: ${mode}`, async ({ page }) => {
    test.skip(
      process.env.RICHTIME_PREVIEW === "1",
      "Uses a synthetic Vite fixture",
    );
    const mobile = mode !== "native";
    await page.setViewportSize({ width: mobile ? 360 : 1440, height: 900 });
    await page.emulateMedia({ colorScheme: mobile ? "dark" : "light" });
    await page.route("**/res.cloudinary.com/**", (route) => route.abort());
    await page.route("**/src/main.tsx*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'import "/tests/fixtures/storefront-favorites.tsx";',
      }),
    );
    await page.addInitScript((mode) => {
      const calls: (ShareData | string)[] = [];
      Object.assign(window, { calls });
      Object.defineProperties(navigator, {
        canShare: { value: () => mode !== "cannot-share" },
        share: {
          value:
            mode === "clipboard" || mode === "unsupported"
              ? undefined
              : async (data: ShareData) => {
                  calls.push(data);
                  if (mode === "cancel")
                    throw new DOMException("Cancelled", "AbortError");
                  if (mode === "denied" || mode === "blocked")
                    throw new DOMException("Blocked", "NotAllowedError");
                },
        },
        clipboard: {
          value:
            mode === "unsupported"
              ? undefined
              : {
                  async writeText(url: string) {
                    calls.push(url);
                    if (mode === "blocked")
                      throw new DOMException("Blocked", "NotAllowedError");
                  },
                },
        },
      });
    }, mode);
    await page.goto("/products/product-2?tracking=ignored#details");
    const url = new URL("/products/product-2", page.url()).href;
    const button = page.getByRole("button", { name: "مشاركة المنتج" });
    await expect(button).toHaveCSS("direction", "rtl");
    await expect(page.locator("html")).toHaveCSS(
      "color-scheme",
      mobile ? "dark" : "light",
    );
    const inquiry = page.getByRole("link", { name: "استفسار واتساب" });
    const href = await inquiry.getAttribute("href");
    await button.press("Enter");
    await expect(
      page.getByRole("status").filter({ hasText: message }),
    ).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(inquiry).toHaveAttribute("href", href!);
    expect(await page.evaluate(() => Reflect.get(window, "calls"))).toEqual([
      ...(shared ? [{ title: "منتج تجريبي 2", url }] : []),
      ...(copied ? [url] : []),
    ]);
    if (mode === "unsupported" || mode === "blocked") {
      const input = page.getByRole("textbox", { name: "رابط المنتج" });
      await expect(input).toHaveValue(url);
      await expect(input).not.toBeEditable();
    }
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
  });
}
