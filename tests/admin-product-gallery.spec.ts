import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.skip(process.env.RICHTIME_PREVIEW === "1", "Synthetic Vite client only");
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'import "/tests/fixtures/admin-product-router.tsx";',
    }),
  );
  await page.route("https://*.cloudinary.com/**", (route) => route.abort());
});

async function openForm(page: Page) {
  await page.goto("/admin/products/new");
  await page.locator("#name").fill("منتج تجريبي");
  await page.locator("#categoryId").selectOption("fixture");
  await page.locator("#price").fill("12.34");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "navy";
    context.fillRect(0, 0, 24, 24);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return {
    name: "synthetic.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
}

for (const [width, colorScheme] of [
  [360, "dark"],
  [1440, "light"],
] as const) {
  test(
    "manages verified images transactionally at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 820 });
      await page.emulateMedia({ colorScheme });
      let attempts = 0;
      await page.route("**/fixture-upload/*", async (route) => {
        attempts++;
        expect(route.request().postDataBuffer()?.toString("latin1")).toContain(
          'filename="richtime-',
        );
        await route.fulfill({
          status: attempts === 2 ? 500 : 200,
          json: { public_id: "untrusted" },
        });
      });
      const file = await openForm(page);
      await page.route("https://res.cloudinary.com/**", (route) =>
        route.fulfill({ body: file.buffer, contentType: "image/png" }),
      );
      const picker = page.getByLabel("اختيار صور المنتج");
      await picker.setInputFiles(Array(7).fill(file));
      await expect(page.getByRole("alert")).toContainText("ست صور");
      expect(attempts).toBe(0);
      await picker.setInputFiles([file, file]);
      const save = page.getByRole("button", { name: "حفظ المسودة" });
      await expect(
        page.getByRole("button", { name: "إعادة المحاولة" }),
      ).toBeVisible();
      await expect(save).toBeDisabled();
      await expect(page.getByText(/تم التحقق ·/)).toHaveCount(1);
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(page.getByText(/تم التحقق ·/)).toHaveCount(2);
      await expect(page.locator("#name")).toHaveValue("منتج تجريبي");
      await expect(page.locator("form img")).toHaveCount(2);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.getByLabel("وصف الصورة 2").fill("جانبية");
      await page
        .getByRole("button", { name: "رئيسية", exact: true })
        .nth(1)
        .click();
      await page.getByRole("button", { name: "تقديم الصورة 2" }).click();
      await page.locator("#slug").fill("taken");
      await save.click();
      await expect(page.getByRole("alert")).toContainText("مستخدم");
      await expect(page.getByLabel("وصف الصورة 1")).toHaveValue("جانبية");
      await page.locator("#slug").fill("");
      await save.click();
      await expect(page.getByText("محفوظة", { exact: true })).toHaveCount(2);
      const payload = () =>
        page.evaluate(() => JSON.parse(document.body.dataset.payload!));
      expect((await payload()).gallery).toEqual([
        { assetId: "image-3", alt: "جانبية", isPrimary: true },
        { assetId: "image-1", isPrimary: false },
      ]);
      expect(attempts).toBe(3);
      await expect(page.locator("form img").first()).toHaveAttribute(
        "src",
        /image-3.png/,
      );
      await page.getByLabel("استبدال الصورة 1").setInputFiles(file);
      await expect(page.getByText(/تم التحقق ·/)).toHaveCount(1);
      expect(
        await page.evaluate(() => JSON.parse(document.body.dataset.ticket!)),
      ).toMatchObject({ purpose: "replacement", replacementOf: "image-3" });
      await page.getByRole("button", { name: "إزالة الصورة 2" }).click();
      expect((await payload()).gallery).toHaveLength(2);
      await page.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(page.getByText("تم حفظ التغييرات.")).toBeVisible();
      expect((await payload()).gallery).toEqual([
        { assetId: "image-4", isPrimary: true, alt: "جانبية" },
      ]);
      await page.getByRole("button", { name: "إزالة الصورة 1" }).click();
      await page.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(
        page.getByRole("button", { name: "حفظ التغييرات" }),
      ).toBeDisabled();
      expect((await payload()).gallery).toEqual([]);
    },
  );
}

test("cancels an in-flight replacement without discarding the original or other edits", async ({
  page,
}) => {
  const file = await openForm(page);
  let release!: () => void;
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/fixture-upload/*", async (route) => {
    if (route.request().url().endsWith("image-2")) await paused;
    await route.fulfill({ json: {} });
  });
  await page.getByLabel("اختيار صور المنتج").setInputFiles(file);
  await expect(page.getByText(/تم التحقق ·/)).toHaveCount(1);
  await page.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect(page.getByText("محفوظة", { exact: true })).toBeVisible();
  await page.locator("#name").fill("تعديل محفوظ محليًا");
  await page.getByLabel("استبدال الصورة 1").setInputFiles(file);
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.getByRole("button", { name: "إلغاء الاستبدال" }).click();
  release();
  await expect(page.locator("body")).toHaveAttribute(
    "data-abandoned",
    "image-2",
  );
  await expect(page.locator("body")).toHaveAttribute(
    "data-verified",
    "image-1",
  );
  await expect(page.locator("#name")).toHaveValue("تعديل محفوظ محليًا");
  await expect(page.getByText("محفوظة", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByText("تم حفظ التغييرات.")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(document.body.dataset.payload!)),
  ).not.toHaveProperty("gallery");
});

test("keeps gallery-only changes unsaved and discards them without a product write", async ({
  page,
}) => {
  const file = await openForm(page);
  await page.route("**/fixture-upload/*", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.getByRole("button", { name: "حفظ المسودة" }).click();
  await expect(page.getByText("تم حفظ المسودة.")).toBeVisible();
  await page.getByLabel("اختيار صور المنتج").setInputFiles(Array(6).fill(file));
  await expect(page.getByText(/تم التحقق ·/)).toHaveCount(6);
  await expect(page.getByRole("button", { name: "إضافة صور" })).toBeDisabled();
  await page.getByRole("button", { name: "إزالة الصورة 1" }).click();
  await expect(
    page.getByRole("button", { name: "رئيسية", exact: true }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText("تغييرات غير محفوظة", { exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "تجاهل التغييرات" }).click();
  await expect(page.locator("form img")).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-saves", "1");
  await expect(
    page.getByRole("button", { name: "حفظ التغييرات" }),
  ).toBeDisabled();
});

test("guards publishing, live edits, withdrawal and deletion with two images", async ({
  page,
}) => {
  const file = await openForm(page);
  await page.route("**/fixture-upload/*", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route("https://res.cloudinary.com/**", (route) =>
    route.fulfill({ body: file.buffer, contentType: "image/png" }),
  );
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const accept = () => page.once("dialog", (dialog) => dialog.accept());
  const cancel = () => page.once("dialog", (dialog) => dialog.dismiss());
  await button("حفظ المسودة").click();
  await expect(button("نشر المنتج")).toBeDisabled();
  await expect(page.getByText("أضف وصفًا للمنتج.")).toBeVisible();
  await page.locator("#description").fill("وصف تجريبي");
  await page.getByLabel("اختيار صور المنتج").setInputFiles([file, file]);
  await expect(page.getByText(/تم التحقق ·/)).toHaveCount(2);
  await button("تقديم الصورة 2").click();
  await expect(button("نشر المنتج")).toBeDisabled();
  await expect(button("حذف المنتج")).toBeDisabled();
  await button("حفظ التغييرات").click();
  await expect(button("نشر المنتج")).toBeEnabled();
  cancel();
  await button("نشر المنتج").click();
  await expect(page.locator("body")).not.toHaveAttribute(
    "data-operation",
    "products:publishAdmin",
  );
  await page.evaluate(() => {
    document.body.dataset.reject = "products:publishAdmin";
  });
  accept();
  await button("نشر المنتج").click();
  await expect(page.getByRole("alert")).toContainText("الصور");
  await page.evaluate(() => {
    delete document.body.dataset.reject;
  });
  accept();
  await button("نشر المنتج").click();
  await expect(page.getByText("منشور", { exact: true })).toBeVisible();
  await page.locator("#price").fill("50.25");
  await expect(button("إلغاء النشر")).toBeDisabled();
  cancel();
  await button("حفظ التغييرات").click();
  await expect(page.locator("#price")).toHaveValue("50.25");
  accept();
  await button("حفظ التغييرات").click();
  await expect(page.getByText("تم حفظ التغييرات.")).toBeVisible();
  await expect(page.locator("form img").first()).toHaveAttribute(
    "src",
    /image-2.png/,
  );
  accept();
  await button("إلغاء النشر").click();
  await expect(page.getByText("تم إلغاء النشر.")).toBeVisible();
  await expect(page.locator("form img")).toHaveCount(2);
  accept();
  await button("نشر المنتج").click();
  await expect(button("إلغاء النشر")).toBeVisible();
  cancel();
  await button("حذف المنتج").click();
  await expect(page.getByText("منشور", { exact: true })).toBeVisible();
  accept();
  await button("حذف المنتج").click();
  await expect(page.getByText("تم حذف المنتج.")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
});

test("refreshes only temporary images while editing", async ({ page }) => {
  const file = await openForm(page);
  await page.route("**/fixture-upload/*", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.getByLabel("اختيار صور المنتج").setInputFiles(file);
  await expect(page.getByText(/تم التحقق ·/)).toHaveCount(1);
  await page.evaluate(() => {
    const future = Date.now() + 7_200_000;
    Date.now = () => future;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("body")).toHaveAttribute(
    "data-renewed",
    JSON.stringify({ assetIds: ["image-1"] }),
  );
});
