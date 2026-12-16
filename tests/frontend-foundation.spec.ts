import { expect, test, type Locator, type Page } from "@playwright/test";

import { adminNavItems } from "../src/components/admin/admin-navigation";
import { formatEgp } from "../src/lib/currency";
import { formatNumber, formatPercent } from "../src/lib/numbers";

test("serves the shopping cart favicon as a decodable PNG", async ({
  page,
}) => {
  await offlineShell(page);
  await page.goto("/");
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute("href", "/images/favicon.png");
  expect(
    await icon.evaluate(async (link: HTMLLinkElement) => {
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }),
  ).toEqual([64, 64]);
});

test("formats piastres as exact Egyptian pounds with Latin digits", () => {
  expect(formatEgp(12_345)).toContain("123.45");
  expect(formatEgp(12_345)).toContain("ج.م.");
  expect(formatEgp(Number.MAX_SAFE_INTEGER)).toContain("90,071,992,547,409.91");
  expect(formatNumber(1234)).toBe("1,234");
  expect(formatNumber(0)).toBe("0");
  expect(formatPercent(20)).toBe("20%");
  for (const output of [
    formatEgp(12_345),
    formatNumber(1234),
    formatPercent(20),
  ])
    expect(output).not.toMatch(/[٠-٩۰-۹]/);
});

test("renders the Arabic admin login and redirects anonymous protection safely", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/admin");
  await expect(page.locator(".storefront")).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: "دخول الإدارة", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "المتابعة عبر Google" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "العودة إلى المتجر" }),
  ).toHaveAttribute("href", "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
});

test("renders the protected admin layout preview in development", async ({
  page,
}) => {
  test.skip(
    Boolean(process.env.RICHTIME_PREVIEW),
    "the development-only layout preview is not mounted in the production preview",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.route("**/src/providers/backend-provider.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "export const BackendProvider = ({children})=>children; export const useBackendAvailability=()=>false;",
    }),
  );
  await page.goto("/admin/login");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator(".storefront")).toHaveCount(0);
  await page.goto("/dev/admin-layout");
  await expect(page.locator(".storefront")).toHaveCount(0);

  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("button", { name: "فتح قائمة الإدارة" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "العودة إلى المتجر" }),
  ).toHaveAttribute("href", "/");
  await expect(page.getByRole("button", { name: /^المظهر:/ })).toBeVisible();

  await page.getByRole("button", { name: "فتح قائمة الإدارة" }).click();
  const drawer = page.getByRole("dialog", { name: "قائمة الإدارة" });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole("navigation", { name: "تنقل الإدارة" }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("navigation", { name: "تنقل الإدارة" }).getByRole("link"),
  ).toHaveCount(adminNavItems.length);
  await drawer
    .getByRole("navigation", { name: "تنقل الإدارة" })
    .getByRole("link", { name: "المنتجات" })
    .click();
  await expect(page).toHaveURL(/\/dev\/admin-layout\/products$/);
  await expect(
    page.getByRole("heading", { name: "المنتجات", level: 1 }),
  ).toBeVisible();

  await page.setViewportSize({ width: 1024, height: 844 });
  await expect(
    page.getByRole("navigation", { name: "تنقل الإدارة" }),
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("navigation", { name: "تنقل الإدارة" })
      .getByRole("link", { name: "المنتجات" }),
  ).toHaveAttribute("aria-current", "page");

  const collapse = page.getByRole("button", {
    name: "طي الشريط الجانبي",
  });
  await collapse.click();
  await expect(
    page.getByRole("button", { name: "توسيع الشريط الجانبي" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("richtime-admin-sidebar")),
    )
    .toBe("collapsed");

  const routes = adminNavItems.map(
    (item) => [item.to.replace(/^\/admin\/?/, ""), item.title] as const,
  );
  for (const [routePath, heading] of routes) {
    const path = routePath
      ? `/dev/admin-layout/${routePath}`
      : "/dev/admin-layout";
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: heading, level: 1 }),
    ).toBeVisible();
  }
});

test("keeps public catalog routes accessible without authentication", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "الأقسام" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("navigates the storefront by keyboard and marks the current section", async ({
  page,
}) => {
  await offlineShell(page);
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "تخطَّ إلى المحتوى" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const sections = page.getByRole("navigation", { name: "الأقسام" });
  await expect(sections.getByRole("link")).toHaveCount(sectionRoutes.length);
  const perfumes = sections.getByRole("link", { name: "برفانات" });
  await perfumes.press("Enter");
  await expect(page).toHaveURL(/\/categories\/perfumes$/);
  await expect(
    page.getByRole("heading", { name: "برفانات", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
  await expect(perfumes).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "عروض" }).click();
  await expect(
    page.getByRole("heading", { name: "العروض", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "المفضلة" }).click();
  await expect(
    page.getByRole("heading", { name: "المفضلة", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "البحث في الكتالوج" }),
  ).toBeEnabled();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`loads and refreshes nested routes in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const routes = [
      ["/categories/perfumes", "برفانات"],
      ["/categories/toys", "ألعاب أطفال"],
      ["/categories/stationery", "أدوات مكتبية"],
      ["/categories/gifts", "هدايا"],
      ["/categories/mens-bags", "شنط رجالي"],
      ["/categories/womens-bags", "شنط حريمي"],
      ["/offers", "العروض"],
      ["/products/sample", "الصفحة غير موجودة"],
      ["/search?q=sample", "البحث"],
      ["/favorites", "المفضلة"],
      ["/categories/missing", "الصفحة غير موجودة"],
      ["/missing/path", "الصفحة غير موجودة"],
    ];

    for (const [path, title] of routes) {
      expect((await page.goto(path))?.ok()).toBe(true);
      const heading = page.getByRole("heading", { name: title, level: 1 });
      await expect(heading).toBeVisible();
      expect((await page.reload())?.ok()).toBe(true);
      await expect(heading).toBeVisible();
    }

    await page.getByRole("link", { name: "العودة إلى الرئيسية" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
}

test("defaults to system and persists explicit theme choices", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const root = page.locator("html");
  const trigger = page.getByRole("button", { name: /^المظهر/ });
  await expect(root).toHaveAttribute("data-theme-preference", "system");
  await expect(root).toHaveCSS("color-scheme", "dark");

  await trigger.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitemradio", { name: "داكن" }).press("Enter");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await expect(trigger).toBeFocused();
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(root).toHaveAttribute("data-theme-preference", "dark");
  await expect(root).toHaveClass(/\bdark\b/);

  await trigger.click();
  await page.getByRole("menuitemradio", { name: "حسب النظام" }).click();
  await expect(root).toHaveAttribute("data-theme-preference", "system");
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme-preference", "system");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveCSS("color-scheme", "dark");

  await trigger.click();
  await page.getByRole("menuitemradio", { name: "فاتح" }).click();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme-preference", "light");
  await expect(root).toHaveCSS("color-scheme", "light");
});

test("applies the stored theme in the HTML before application scripts run", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("richtime-theme", "dark");
  });
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByRole("main")).toHaveCount(0);
});

const sectionRoutes = [
  { label: "عروض", path: "/offers", heading: "العروض" },
  { label: "برفانات", path: "/categories/perfumes", heading: "برفانات" },
  { label: "ألعاب أطفال", path: "/categories/toys", heading: "ألعاب أطفال" },
  {
    label: "أدوات مكتبية",
    path: "/categories/stationery",
    heading: "أدوات مكتبية",
  },
  { label: "هدايا", path: "/categories/gifts", heading: "هدايا" },
  { label: "شنط رجالي", path: "/categories/mens-bags", heading: "شنط رجالي" },
  { label: "شنط حريمي", path: "/categories/womens-bags", heading: "شنط حريمي" },
];

async function offlineShell(page: Page) {
  if (process.env.RICHTIME_PREVIEW !== "1")
    await page.route("**/src/providers/backend-provider.tsx*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `export * from "/tests/fixtures/public-category-provider.tsx";
          import {initialCategories} from "/shared/categories.ts";
          window.dispatchEvent(new CustomEvent("fixture:categories",{detail:initialCategories}));`,
      }),
    );
}

async function expectCategoryBar(navigation: Locator) {
  const links = navigation.getByRole("link");
  await expect(links).toHaveText(sectionRoutes.map(({ label }) => label));
  const list = navigation.getByRole("list");
  const compact = navigation.page().viewportSize()!.width < 1024;
  await expect(list).toHaveCSS("overflow-x", compact ? "visible" : "auto");
  const boxes = await links.evaluateAll((nodes) =>
    nodes.map((el) => el.getBoundingClientRect().toJSON()),
  );
  for (const [i, box] of boxes.entries()) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    if (!compact) expect(box.top).toBe(boxes[0].top);
    if (i && box.top === boxes[i - 1].top)
      expect(box.right).toBeLessThanOrEqual(boxes[i - 1].left);
  }
  if (compact) {
    expect(await list.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    expect(
      await links.evaluateAll((nodes) =>
        nodes.every(
          (n) =>
            n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight,
        ),
      ),
    ).toBe(true);
    expect(new Set(boxes.map((box) => box.top)).size).toBeLessThanOrEqual(2);
    for (const link of await links.all())
      await expect(link).toBeInViewport({ ratio: 1 });
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [320, 360, 375, 390, 430, 640, 768, 1024, 1440]) {
    test(`lays out and operates the storefront shell at ${width}px in ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await offlineShell(page);
      await page.goto("/");
      const root = page.locator("html");
      await expect(root).toHaveAttribute("lang", "ar");
      await expect(root).toHaveAttribute("dir", "rtl");
      await expect(root).toHaveCSS("color-scheme", colorScheme);
      for (const landmark of ["banner", "contentinfo"] as const) {
        const brand = page.getByRole(landmark).getByRole("link", {
          name: "Richtime، الصفحة الرئيسية",
        });
        const logo = brand.getByRole("img", { name: "Richtime", exact: true });
        await expect(brand).toHaveAttribute("href", "/");
        await expect(brand).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(logo).toHaveAttribute(
          "src",
          `/images/logo-${colorScheme}.webp`,
        );
        await expect(logo).toHaveCSS("object-fit", "contain");
        await expect(logo).toBeVisible();
        const height = width < 640 ? 48 : width < 1024 ? 56 : 64;
        await expect(logo).toHaveCSS("height", `${height}px`);
        await expect(logo).toHaveCSS("width", `${height * 1.5}px`);
        expect(
          await logo.evaluate(async (image: HTMLImageElement) => {
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          }),
        ).toEqual([336, 224]);
      }
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });

      const navigation = page.getByRole("navigation", { name: "الأقسام" });
      await expectCategoryBar(navigation);
      const header = page.getByRole("banner");
      const search = header.getByRole("search");
      const bounds = (await search.boundingBox())!;
      const input = search.getByRole("searchbox");
      const submit = search.getByRole("button");
      const before = await input.boundingBox();
      await input.focus();
      await expect(input).toHaveCSS("padding", "8px 12px");
      await expect(search).toHaveCSS("outline-style", "solid");
      await expect(input).toHaveCSS("outline-style", "none");
      await expect(input).toHaveCSS("box-shadow", "none");
      expect(await input.boundingBox()).toEqual(before);
      await page.keyboard.press("Tab");
      await expect(submit).toBeFocused();
      await expect(submit).toHaveCSS("outline-style", "none");
      await expect(search).toHaveCSS("outline-width", "2px");
      expect(await search.boundingBox()).toEqual(bounds);
      await expect(input).toHaveCSS("transition-duration", "1e-05s");
      const logo = (await header
        .getByRole("link", { name: /Richtime/ })
        .boundingBox())!;
      if (width < 768) {
        expect(bounds.y).toBeGreaterThan(logo.y + logo.height);
        expect(bounds.width).toBe(width - (width < 640 ? 32 : 48));
      } else {
        expect(bounds.y).toBeLessThan(logo.y + logo.height);
        expect(bounds.width).toBeGreaterThan(width * 0.5);
      }
      for (const control of await header.locator("input,button,a").all()) {
        const box = (await control.boundingBox())!;
        expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(44);
      }
      await header.getByRole("button", { name: /المظهر/ }).press("Enter");
      const choice = page.getByRole("menuitemradio").first();
      await expect(choice).toBeVisible();
      await expect
        .poll(async () => (await choice.boundingBox())?.height)
        .toBeGreaterThanOrEqual(44);
      await page.keyboard.press("Escape");
      await expect(
        header.getByRole("button", { name: /المظهر/ }),
      ).toBeFocused();
      expect(
        await root.evaluate((html) => html.scrollWidth - html.clientWidth),
      ).toBe(0);

      const links = navigation.getByRole("link");
      await links.first().focus();
      for (const [index, link] of (await links.all()).entries()) {
        if (index > 0) await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
        await expect(link).toHaveCSS("outline-style", "solid");
      }
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(
        (url) => url.pathname === "/categories/womens-bags",
      );

      for (const { label, path, heading } of sectionRoutes) {
        const card = navigation.getByRole("link", { name: label });
        await card.click();
        await expect(page).toHaveURL((url) => url.pathname === path);
        await expect(
          page.getByRole("heading", { name: heading, level: 1 }),
        ).toBeVisible();
        await expect(card).toHaveAttribute("aria-current", "page");
      }
    });
  }

  test(`wraps categories in a constrained tablet container in ${colorScheme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.emulateMedia({ colorScheme });
    await offlineShell(page);
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "الأقسام" });
    await navigation.evaluate((element) => {
      element.style.maxInlineSize = "36rem";
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expectCategoryBar(navigation);
  });
}
