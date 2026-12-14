import { expect, test, type Locator } from "@playwright/test";

import { adminNavItems } from "../src/components/admin/admin-navigation";
import { formatEgp } from "../src/lib/currency";

test("formats piastres as exact Egyptian pounds in Arabic", () => {
  expect(formatEgp(12_345)).toContain("١٢٣٫٤٥");
  expect(formatEgp(12_345)).toContain("ج.م.");
  expect(formatEgp(Number.MAX_SAFE_INTEGER)).toContain("٩٠٬٠٧١٬٩٩٢٬٥٤٧٬٤٠٩٫٩١");
});

test("renders the Arabic admin login and redirects anonymous protection safely", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/admin");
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
  await page.goto("/dev/admin-layout");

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

async function expectCategoryGrid(navigation: Locator, expectedRows: number[]) {
  const links = navigation.getByRole("link");
  await expect(links).toHaveText(sectionRoutes.map(({ label }) => label));
  for (const link of await links.all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }

  const { grid, rowGap, columnGap, cards } = await navigation
    .getByRole("list")
    .evaluate((list) => {
      const style = getComputedStyle(list);
      const gridBounds = list.getBoundingClientRect();
      return {
        grid: { left: gridBounds.left, right: gridBounds.right },
        rowGap: parseFloat(style.rowGap),
        columnGap: parseFloat(style.columnGap),
        cards: Array.from(list.querySelectorAll("a"), (link) => {
          const bounds = link.getBoundingClientRect();
          const label = link.lastElementChild;
          const icon = link.querySelector("svg");
          if (!(label instanceof HTMLElement) || !icon) {
            throw new Error(
              "Expected an icon and a text label in each category card",
            );
          }

          const range = document.createRange();
          range.selectNodeContents(label);
          const labelBounds = label.getBoundingClientRect();
          const labelStyle = getComputedStyle(label);
          const textFits =
            label.scrollWidth <= label.clientWidth + 1 &&
            (labelStyle.overflowY === "visible" ||
              label.scrollHeight <= label.clientHeight + 1) &&
            Array.from(range.getClientRects()).every(
              (line) =>
                line.left >= labelBounds.left - 1 &&
                line.right <= labelBounds.right + 1 &&
                line.top >= bounds.top &&
                line.bottom <= bounds.bottom,
            );

          return {
            top: bounds.top,
            bottom: bounds.bottom,
            left: bounds.left,
            right: bounds.right,
            width: bounds.width,
            height: bounds.height,
            iconSize: icon.getBoundingClientRect().width,
            fontSize: parseFloat(labelStyle.fontSize),
            textFits,
          };
        }),
      };
    });

  const rows: (typeof cards)[] = [];
  for (const card of cards) {
    const row = rows.at(-1);
    if (row && Math.abs(card.top - row[0].top) < 1) {
      row.push(card);
    } else {
      rows.push([card]);
    }
    expect(card.width).toBeGreaterThanOrEqual(44);
    expect(card.height).toBeGreaterThanOrEqual(44);
    expect(card.fontSize).toBeGreaterThanOrEqual(14);
    expect(card.textFits).toBe(true);
    expect(Math.abs(card.height - cards[0].height)).toBeLessThan(1);
    expect(card.iconSize).toBe(cards[0].iconSize);
  }

  expect(rows.map((row) => row.length)).toEqual(expectedRows);
  for (const [rowIndex, row] of rows.entries()) {
    expect(Math.abs(row[0].right - grid.right)).toBeLessThan(1);
    expect(Math.abs(row[row.length - 1].left - grid.left)).toBeLessThan(1);
    for (const [columnIndex, card] of row.entries()) {
      expect(Math.abs(card.width - row[0].width)).toBeLessThan(1);
      if (columnIndex > 0) {
        expect(
          Math.abs(row[columnIndex - 1].left - card.right - columnGap),
        ).toBeLessThan(1);
      }
    }
    if (rowIndex > 0) {
      expect(
        Math.abs(row[0].top - rows[rowIndex - 1][0].bottom - rowGap),
      ).toBeLessThan(1);
    }
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [320, 360, 390, 430, 640, 768, 1024, 1440]) {
    test(`lays out and operates all category cards at ${width}px in ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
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
          `/images/logo-${colorScheme}.png`,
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
        ).toEqual([1536, 1024]);
      }
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });

      const navigation = page.getByRole("navigation", { name: "الأقسام" });
      await expectCategoryGrid(
        navigation,
        width < 640 ? [3, 3, 1] : width < 1024 ? [4, 3] : [7],
      );
      expect(
        await root.evaluate((html) => html.scrollWidth - html.clientWidth),
      ).toBe(0);

      const links = navigation.getByRole("link");
      await links.first().focus();
      for (const [index, link] of (await links.all()).entries()) {
        if (index > 0) await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS("outline-style", "solid");
      }
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(
        (url) => url.pathname === "/categories/womens-bags",
      );

      for (const { label, path, heading } of sectionRoutes) {
        const card = navigation.getByRole("link", { name: label });
        await card.click({ position: { x: 5, y: 5 } });
        await expect(page).toHaveURL((url) => url.pathname === path);
        await expect(
          page.getByRole("heading", { name: heading, level: 1 }),
        ).toBeVisible();
        await expect(card).toHaveAttribute("aria-current", "page");
      }
    });
  }

  test(`uses the three-column fallback in a constrained tablet container in ${colorScheme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "الأقسام" });
    await navigation.evaluate((element) => {
      element.style.maxInlineSize = "36rem";
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expectCategoryGrid(navigation, [3, 3, 1]);
  });
}
