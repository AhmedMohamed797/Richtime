import { expect, test } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import {
  getFunctionName,
  type FunctionArgs,
  type FunctionReference,
} from "convex/server";
import { basename } from "node:path";
import process from "node:process";
import { api, internal } from "../convex/_generated/api";

function disposableOrigin() {
  const {
    RICHTIME_PUBLIC_DIR: dir,
    RICHTIME_PUBLIC_CLOUD: port,
    VITE_CONVEX_URL,
  } = process.env;
  const origin = `http://127.0.0.1:${port}`;
  if (
    process.cwd() !== dir ||
    !/^public-query-test-[\w-]+$/.test(basename(dir)) ||
    !/^\d+$/.test(port ?? "") ||
    port === "3210" ||
    VITE_CONVEX_URL !== origin
  )
    throw Error(
      "Backend smoke requires the identity-checked disposable runner",
    );
  return origin;
}

test("React receives the local Convex query result", async ({ page }) => {
  const origin = disposableOrigin();
  await page.goto("/tests/fixtures/backend.html");
  await expect(page.locator("html")).toHaveAttribute(
    "data-backend-origin",
    origin,
  );
  await expect(page.locator("output")).toHaveText("ok");
});

test("anonymous callers cannot invoke any catalog writer or maintenance operation", async ({
  request,
}) => {
  const origin = disposableOrigin();
  const client = new ConvexHttpClient(origin, { logger: false });
  const { page } = await client.query(api.products.listLatest, {
    paginationOpts: { cursor: null, numItems: 20 },
  });
  const [category] = await client.query(api.categories.listPublic, {});
  expect(page).toHaveLength(8);
  const id = page[0].id,
    categoryId = category.id;

  async function denied<
    Ref extends FunctionReference<"query" | "mutation", "internal">,
  >(method: Ref["_type"], ref: Ref, args: FunctionArgs<Ref>) {
    const path = getFunctionName(ref);
    const response = await request.post(`${origin}/api/${method}`, {
      maxRedirects: 0,
      data: { path, args, format: "json" },
    });
    const result = await response.json();
    expect(result.status, path).toBe("error");
    expect(result.errorMessage, path).toMatch(/public function/i);
    expect(result.errorMessage, path).toContain(path);
  }

  const c = internal.catalog,
    m = internal.catalogMaintenance;
  await denied("mutation", c.saveProduct, {
    id,
    data: {
      categoryId,
      name: "Fictional draft",
      price: 100,
      stock: 0,
      colors: [],
      description: "",
      images: [],
      isOffer: false,
      isActive: false,
    },
  });
  await denied("mutation", c.deleteProduct, { id });
  await denied("mutation", c.saveCategory, {
    id: categoryId,
    data: { name: "Fictional section", sortOrder: 0, isActive: true },
  });
  await denied("mutation", c.deleteCategory, { id: categoryId });
  await denied("mutation", c.syncCategory, { id: categoryId });
  await denied("mutation", c.saveSettings, { data: {} });
  await denied("query", m.status, {});
  await denied("mutation", m.begin, { operation: "rebuild" });
  await denied("mutation", m.begin, { operation: "verify" });
  for (const ref of [m.step, m.activate, m.rollback, m.close])
    await denied("mutation", ref, {});
});
