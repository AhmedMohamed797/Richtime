import { expect, test } from "@playwright/test";

test("admin categories subscribe on internal navigation and reflect saves", async ({
  page,
}) => {
  test.skip(process.env.RICHTIME_PREVIEW === "1", "Uses a Vite source fixture");
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-category-router.tsx";',
    }),
  );
  await page.goto("/admin");
  const link = page.getByRole("link", { name: /الأقسام/ });
  await link.click();
  await expect(page).toHaveURL(/\/admin\/categories$/);
  const name = page.getByLabel("اسم القسم");
  await expect(name).toHaveValue("قسم تجريبي");
  await name.fill("  قسم معدل  ");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByText("قسم معدل", { exact: true })).toBeVisible();
  await expect(name).toHaveValue("قسم معدل");
  await page.getByRole("button", { name: "إخفاء القسم" }).click();
  await expect(page.getByRole("button", { name: "إظهار القسم" })).toBeVisible();
  await page.goBack();
  await link.click();
  await expect(name).toHaveValue("قسم معدل");
});

test("confirms before discarding unsaved category edits", async ({ page }) => {
  test.skip(process.env.RICHTIME_PREVIEW === "1", "Uses a Vite source fixture");
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-category-router.tsx";',
    }),
  );
  await page.goto("/admin/categories");
  const name = page.getByLabel("اسم القسم");
  await expect(name).toHaveValue("قسم تجريبي");
  await name.fill("قسم معدل");
  let message = "";
  page.once("dialog", async (dialog) => {
    message = dialog.message();
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: "fixture leave" }).click();
  await expect(page).toHaveURL(/\/admin\/categories$/);
  expect(message).toContain("ستفقد التغييرات غير المحفوظة على الأقسام");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "fixture leave" }).click();
  await expect(page).toHaveURL(/\/admin\/done$/);
  await expect(page.getByText("تمت المغادرة")).toBeVisible();
});
