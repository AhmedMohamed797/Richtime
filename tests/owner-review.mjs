import { chromium, expect } from "@playwright/test";
import process from "node:process";
import console from "node:console";

const origin = "http://localhost:5173";
const browser = await chromium.launch({ channel: "msedge", headless: false });
const context = await browser.newContext({
  viewport: null,
  serviceWorkers: "block",
});

// Use an isolated browser context so refresh and pasted product URLs stay in the fixture.
await context.route("**/*", async (route) => {
  const request = route.request();
  const url = new globalThis.URL(request.url());
  if (url.hostname === "res.cloudinary.com") {
    const [, index, size] = /perfume-(\d+)-(\d+)/.exec(url.pathname) ?? [];
    const shade = [
      "#8c453a",
      "#466a62",
      "#885473",
      "#a87634",
      "#536380",
      "#665475",
    ][Number(index ?? 0) % 6];
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
      <defs><linearGradient id="glass"><stop stop-color="${shade}"/><stop offset=".3" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="${shade}"/></linearGradient></defs>
      <rect width="400" height="400" fill="#f5eee4"/>
      <ellipse cx="204" cy="347" rx="116" ry="12" fill="#423425" opacity=".13"/>
      <rect x="154" y="52" width="92" height="56" rx="8" fill="#302825"/>
      <rect x="167" y="107" width="66" height="24" fill="#b69158"/>
      <rect x="103" y="128" width="194" height="216" rx="28" fill="url(#glass)" stroke="${shade}" stroke-width="4"/>
      <rect x="123" y="183" width="154" height="106" fill="#fffaf1"/>
      <g text-anchor="middle" fill="#342b28" font-family="Georgia" x="200"><text x="200" y="225" font-size="22">Richtime</text><text x="200" y="261" font-size="15">${size ? size + " ml" : "DEMO"}</text></g>
    </svg>`;
    if (url.pathname.endsWith("/home-banner.webp")) {
      const banner = body
        .replace('viewBox="0 0 400 400"', 'viewBox="0 0 800 450"')
        .replace(
          '<rect width="400" height="400" fill="#f5eee4"/>',
          `
          <rect width="800" height="450" fill="#f5eee4"/>
          <defs><g id="sample">`,
        )
        .replace(
          "</svg>",
          `</g></defs>
          <use href="#sample" transform="translate(10 87) scale(.8)" opacity=".8"/>
          <use href="#sample" transform="translate(470 87) scale(.8)" opacity=".8"/>
          <use href="#sample" transform="translate(200 16)"/>
          </svg>`,
        );
      return route.fulfill({ contentType: "image/svg+xml", body: banner });
    }
    const alternate = url.pathname.endsWith("/owner-preview-2.webp");
    return route.fulfill({
      contentType: "image/svg+xml",
      body: alternate
        ? body
            .replaceAll(shade, "#466a62")
            .replace('viewBox="0 0 400 400"', 'viewBox="65 50 270 310"')
        : body,
    });
  }
  if (url.origin !== origin || request.method() !== "GET") return route.abort();
  if (url.pathname === "/src/main.tsx")
    return route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/owner-acceptance.tsx";',
    });
  return route.continue();
});
try {
  const page = await context.newPage();
  if (process.argv.includes("--check-clipboard")) {
    const probe = await context.newPage();
    // Force only the native-share feature check off. The clipboard is real.
    await probe.addInitScript(() =>
      Object.defineProperty(globalThis.navigator, "share", {
        value: undefined,
      }),
    );
    await probe.goto(origin + "/products/perfume-1-50?source=review#test");
    await probe.bringToFront();
    await probe.getByRole("button", { name: "مشاركة المنتج" }).click();
    await expect(probe.getByText("تم نسخ رابط المنتج.")).toBeVisible();
    await context.grantPermissions(["clipboard-read"], { origin });
    await expect
      .poll(() =>
        probe.evaluate(
          async () =>
            (await globalThis.navigator.clipboard.readText()) ===
            globalThis.location.origin + "/products/perfume-1-50",
        ),
      )
      .toBe(true);
    await context.clearPermissions();
    console.log("Clipboard matched canonical URL");
    await probe.close();
  }
  const favorites = await context.newPage();
  await favorites.goto(origin + "/favorites");
  await expect(favorites.getByText("المفضلة فارغة")).toBeVisible();
  favorites.on("close", closeIfEmpty);
  if (process.argv.includes("--details")) {
    const soldOut = await context.newPage();
    soldOut.on("close", closeIfEmpty);
    await soldOut.goto(origin + "/products/learning-toy");
    await expect(
      soldOut.getByRole("link", { name: "استفسار واتساب" }),
    ).toBeVisible();
    await page.goto(origin + "/products/oud-premium");
    await expect(
      page.getByRole("link", { name: "شراء من أمازون" }),
    ).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(4);
    await page.bringToFront();
  } else if (process.argv.includes("--listings")) {
    await page.goto(origin + "/categories/perfumes?listings");
    const cards = page.getByRole("article");
    await expect(cards).toHaveCount(20);
    for (const index of [0, 1, 2, 3, 8]) {
      await cards.nth(index).getByRole("button").click();
    }
    await favorites.goto(origin + "/favorites?listings");
    await expect(favorites.getByRole("article")).toHaveCount(5);
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    await page.bringToFront();
  } else if (process.argv.includes("--home")) {
    const imageOnly = await context.newPage();
    await imageOnly.goto(origin + "/?image-only");
    await expect(
      imageOnly.locator(
        '[aria-labelledby="home-title"] [data-image-status="loaded"]',
      ),
    ).toBeVisible();
    await expect(
      imageOnly.locator('[aria-labelledby="products-title"] article'),
    ).toHaveCount(20);
    imageOnly.on("close", closeIfEmpty);
    await page.goto(origin);
    await expect(page.locator("#home-title")).toBeVisible();
    await expect(
      page.locator('[aria-labelledby="products-title"] article'),
    ).toHaveCount(20);
    await imageOnly.bringToFront();
  } else {
    await page.goto(origin + "/search?q=عطر");
    await expect(page.getByRole("article")).toHaveCount(20);
    await page.bringToFront();
  }
  console.log("Owner review ready");
  context.on("page", (p) => p.on("close", closeIfEmpty));
  function closeIfEmpty() {
    if (!context.pages().length) void browser.close();
  }
  page.on("close", closeIfEmpty);
} catch (error) {
  await browser.close();
  throw error;
}
