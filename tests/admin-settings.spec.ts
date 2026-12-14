import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Uses a synthetic Vite fixture",
  );
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-product-router.tsx";',
    }),
  );
});

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(`manages website settings at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.route("**/fixture-upload/*", (route) =>
      route.fulfill({ status: 200, json: { public_id: "untrusted" } }),
    );
    await page.goto("/admin/settings");
    await expect(
      page.getByRole("heading", { name: "الإعدادات", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("عنوان البنر (اختياري)")).toHaveValue(
      "بنر تجريبي",
    );
    await expect(page.getByLabel("رقم الهاتف (اختياري)")).toHaveValue(
      "+20 100 000 0000",
    );
    await expect(page.getByLabel("رقم واتساب (اختياري)")).toHaveValue(
      "01000000000",
    );
    await expect(page.getByLabel("البريد الإلكتروني (اختياري)")).toHaveValue(
      "shop@richtime.example",
    );
    await expect(page.getByLabel("الاسم")).toHaveValue("فيسبوك");

    await page.getByRole("button", { name: "إضافة رابط" }).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveCount(2);
    await page.getByLabel("الاسم", { exact: true }).nth(1).fill("انستجرام");
    await page
      .getByLabel("الرابط", { exact: true })
      .nth(1)
      .fill("https://instagram.com/x");
    await page.getByRole("button", { name: "حذف الرابط" }).nth(1).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveCount(1);

    await page.getByLabel("البريد الإلكتروني (اختياري)").fill("bad-email");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("alert")).toContainText("بريد");
    expect(
      await page.evaluate(() => document.body.dataset.settingsCalls ?? "0"),
    ).toBe("0");

    await page
      .getByLabel("البريد الإلكتروني (اختياري)")
      .fill("new@richtime.example");
    await page.getByLabel("رقم واتساب (اختياري)").fill("");
    await page.getByLabel("عنوان البنر (اختياري)").fill("بنر جديد");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(
      page.getByRole("button", { name: "جارٍ الحفظ..." }),
    ).toBeDisabled();
    await expect(page.getByRole("status")).toHaveText("تم حفظ الإعدادات.");
    expect(
      await page.evaluate(() =>
        JSON.parse(document.body.dataset.settings ?? "{}"),
      ),
    ).toMatchObject({
      expectedUpdatedAt: 7,
      data: {
        bannerTitle: "بنر جديد",
        email: "new@richtime.example",
      },
    });
    expect(await page.evaluate(() => document.body.dataset.settingsCalls)).toBe(
      "1",
    );

    await page.evaluate(() => {
      document.body.dataset.staleSettings = "1";
    });
    await page.getByLabel("عنوان البنر (اختياري)").fill("محاولة ثانية");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("alert")).toContainText("تغيّرت الإعدادات");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("status")).toHaveText("تم حفظ الإعدادات.");
    expect(await page.evaluate(() => document.body.dataset.settingsCalls)).toBe(
      "2",
    );

    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 24;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "navy";
      context.fillRect(0, 0, 24, 24);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.setInputFiles('input[type="file"]', {
      name: "banner.png",
      mimeType: "image/png",
      buffer: Buffer.from(png ?? "", "base64"),
    });
    await expect(
      page.getByRole("status").filter({ hasText: "رفع الصورة" }),
    ).toBeVisible();
    await page.getByLabel("النص البديل للصورة (اختياري)").fill("غلاف جديد");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("status")).toHaveText("تم حفظ الإعدادات.");
    const payload = await page.evaluate(() =>
      JSON.parse(document.body.dataset.settings ?? "{}"),
    );
    expect(payload.bannerAssetId).toMatch(/^image-\d+$/);
    expect(payload.bannerAlt).toBe("غلاف جديد");
    expect(await page.evaluate(() => document.body.dataset.reserved)).toBe(
      payload.bannerAssetId,
    );
    expect(await page.evaluate(() => document.body.dataset.released)).toBe(
      "banner-old-asset",
    );
    expect(await page.evaluate(() => document.body.dataset.settingsCalls)).toBe(
      "3",
    );

    // Ordinary repeated save must never release the retained banner asset.
    await page.getByLabel("رقم الهاتف (اختياري)").fill("+20 100 999 9999");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("status")).toHaveText("تم حفظ الإعدادات.");
    expect(await page.evaluate(() => document.body.dataset.released)).toBe(
      "banner-old-asset",
    );
    expect(await page.evaluate(() => document.body.dataset.settingsCalls)).toBe(
      "4",
    );

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    let accept = false;
    page.on("dialog", async (dialog) => {
      if (accept) await dialog.accept();
      else await dialog.dismiss();
    });
    await page.getByLabel("عنوان البنر (اختياري)").fill("غير محفوظ");
    async function clickProducts() {
      const menu = page.getByRole("button", { name: "فتح قائمة الإدارة" });
      if (await menu.isVisible()) await menu.click();
      await page.locator('a[href="/admin/products"]:visible').first().click();
    }
    await clickProducts();
    await expect(
      page.getByRole("heading", { name: "الإعدادات", exact: true }),
    ).toBeVisible();
    accept = true;
    await clickProducts();
    await expect(
      page.getByRole("heading", { name: "المنتجات", exact: true }),
    ).toBeVisible();
  });
}

test("reports a banner upload failure without reserving or saving", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/settings");
  await expect(page.getByLabel("عنوان البنر (اختياري)")).toHaveValue(
    "بنر تجريبي",
  );
  await page.route("**/fixture-upload/*", (route) =>
    route.fulfill({ status: 500, body: "upload failed" }),
  );
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "navy";
    context.fillRect(0, 0, 24, 24);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.setInputFiles('input[type="file"]', {
    name: "banner.png",
    mimeType: "image/png",
    buffer: Buffer.from(png ?? "", "base64"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "تعذّر رفع صورة البنر أو التحقق منها",
  );
  expect(
    await page.evaluate(() => document.body.dataset.reserved),
  ).toBeUndefined();
  expect(
    await page.evaluate(() => document.body.dataset.settingsCalls),
  ).toBeUndefined();
  await expect(
    page.getByRole("button", { name: "حفظ الإعدادات" }),
  ).toBeEnabled();
});
