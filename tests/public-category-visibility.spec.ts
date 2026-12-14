import { expect, test } from "@playwright/test";

test("public cards and direct routes follow category visibility and order", async ({
  page,
}) => {
  test.skip(process.env.RICHTIME_PREVIEW === "1", "Uses a Vite source fixture");
  await page.route("**/src/providers/backend-provider.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export * from "/tests/fixtures/public-category-provider.tsx";',
    }),
  );
  const publish = (rows: { slug: string; name: string }[]) =>
    page.evaluate((detail) => {
      window.dispatchEvent(new CustomEvent("fixture:categories", { detail }));
    }, rows);
  const gifts = { slug: "gifts", name: "هدايا" };
  const perfumes = { slug: "perfumes", name: "عطور تجريبية" };
  await page.goto("/categories/perfumes");
  const cards = page
    .getByRole("navigation", { name: "الأقسام" })
    .getByRole("link");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(cards).toHaveText(["عروض"]);
  await expect(heading).toHaveCount(0);
  await publish([gifts]);
  await expect(cards).toHaveText(["عروض", gifts.name]);
  await expect(heading).toHaveText("الصفحة غير موجودة");
  await publish([gifts, perfumes]);
  await expect(cards).toHaveText(["عروض", gifts.name, perfumes.name]);
  await expect(heading).toHaveText(perfumes.name);
  await publish([]);
  await expect(cards).toHaveText(["عروض"]);
  await expect(heading).toHaveText("الصفحة غير موجودة");
  await publish([perfumes, gifts]);
  await expect(cards).toHaveText(["عروض", perfumes.name, gifts.name]);
  await expect(heading).toHaveText(perfumes.name);
  await cards.first().click();
  await expect(page).toHaveURL(/\/offers$/);
  await expect(heading).toHaveText("العروض");
});
