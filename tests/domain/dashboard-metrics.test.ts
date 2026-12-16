import { convexTest } from "convex-test";
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function fixture() {
  vi.useFakeTimers();
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-admin");
  const t = convexTest(schema, modules);
  const user = (googleId: string) =>
    t.run(({ db }) => db.insert("users", { googleId, emailVerified: true }));
  const ownerUserId = await user("synthetic-admin");
  const sessions = new Map([
    ["owner", ownerUserId],
    ["other", await user("synthetic-other")],
  ]);
  t.registerComponent("auth", defineSchema({}), {
    "./_generated/server.ts": async () => ({}),
    "./public.ts": async () => ({
      getSession: queryGeneric({
        args: { sessionId: v.string() },
        handler: (_, { sessionId }) => {
          const userId = sessions.get(sessionId);
          return userId ? { userId } : null;
        },
      }),
    }),
  });
  const admin = t.withIdentity({ subject: "owner" });
  const other = t.withIdentity({ subject: "other" });
  await t.run(({ db }) => db.insert("catalogReadState", { stage: "compact" }));
  return { t, admin, other };
}

function productData(
  categoryId: Id<"categories">,
  patch: Record<string, unknown> = {},
) {
  return {
    categoryId,
    name: "Metric product",
    description: "Fictional metric product",
    price: 100,
    stock: 1,
    colors: [],
    images: [
      {
        publicId: "fixture/metric",
        secureUrl: "https://fixture.invalid/metric",
        width: 1,
        height: 1,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    isActive: true,
    isOffer: false,
    ...patch,
  };
}

async function addCategory(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  name: string,
  isActive = true,
) {
  return t.mutation(internal.catalog.saveCategory, {
    data: { name, isActive, sortOrder: 1 },
  });
}

async function addProduct(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  categoryId: Id<"categories">,
  patch: Record<string, unknown> = {},
  id?: Id<"products">,
) {
  return t.mutation(internal.catalog.saveProduct, {
    id,
    data: productData(categoryId, patch),
  });
}

type DashboardReady = {
  status: "ready";
  metrics: {
    totalProducts: number;
    publishedProducts: number;
    outOfStockProducts: number;
    activeOffers: number;
  };
  categories: Array<{
    id: Id<"categories">;
    slug: string;
    isActive: boolean;
    visible: boolean;
    syncPending: boolean;
    totalProducts: number;
    publishedProducts: number;
  }>;
};

async function dashboard(
  client: Awaited<ReturnType<typeof fixture>>["admin"],
): Promise<DashboardReady> {
  const result = await client.query(api.products.dashboardMetrics, {});
  expect(result.status).toBe("ready");
  return result as DashboardReady;
}

async function runRebuild(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  limit = 2,
) {
  let state: {
    status: string;
    processed?: number;
    cursor?: string | null;
    totals?: DashboardReady["metrics"];
  } = await t.mutation(internal.catalogMaintenance.rebuildStatsBegin, {});
  expect(state.status).toBe("running");
  for (let attempt = 0; attempt < 200; attempt++) {
    state = await t.mutation(internal.catalogMaintenance.rebuildStatsStep, {
      limit,
    });
    if (state.status === "ready") break;
    expect(state.status).toBe("running");
  }
  expect(state.status).toBe("ready");
  return state;
}

async function runVerify(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  limit = 2,
) {
  let state: {
    status: string;
    reason?: string;
    processed?: number;
  } = await t.mutation(internal.catalogMaintenance.verifyStatsBegin, {});
  expect(state.status).toBe("running");
  for (let attempt = 0; attempt < 200; attempt++) {
    state = await t.mutation(internal.catalogMaintenance.verifyStatsStep, {
      limit,
    });
    if (state.status !== "running") break;
  }
  return state;
}

it("serves exact zero counts to the provisioned admin and rejects others", async () => {
  const { t, admin, other } = await fixture();
  for (const name of ["One", "Two", "Three", "Four", "Five", "Six"])
    await addCategory(t, name);

  const fresh = await dashboard(admin);
  expect(fresh.metrics).toEqual({
    totalProducts: 0,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  });
  expect(fresh.categories).toHaveLength(6);
  for (const category of fresh.categories) {
    expect(category.totalProducts).toBe(0);
    expect(category.publishedProducts).toBe(0);
    expect(category.visible).toBe(true);
    expect(category.syncPending).toBe(false);
  }

  await expect(t.query(api.products.dashboardMetrics, {})).rejects.toThrow(
    "UNAUTHENTICATED",
  );
  await expect(other.query(api.products.dashboardMetrics, {})).rejects.toThrow(
    "UNAUTHORIZED_ADMIN",
  );

  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "");
  await expect(admin.query(api.products.dashboardMetrics, {})).rejects.toThrow(
    "ADMIN_NOT_CONFIGURED",
  );
});

it("initializes every pre-existing category when a legacy empty catalog first receives a product write", async () => {
  const { t, admin } = await fixture();
  const categoryIds = await t.run(async ({ db }) => {
    const ids: Id<"categories">[] = [];
    for (let index = 0; index < 6; index++)
      ids.push(
        await db.insert("categories", {
          name: `Legacy ${index}`,
          slug: `legacy-${index}`,
          isActive: true,
          sortOrder: index,
          updatedAt: 1,
        }),
      );
    return ids;
  });

  expect((await dashboard(admin)).metrics).toEqual({
    totalProducts: 0,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  });
  await addProduct(t, categoryIds[0], { stock: 0, isOffer: true });

  const result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 1,
    outOfStockProducts: 1,
    activeOffers: 1,
  });
  expect(result.categories).toHaveLength(6);
  expect(result.categories[0]).toMatchObject({
    totalProducts: 1,
    publishedProducts: 1,
  });
  for (const category of result.categories.slice(1))
    expect(category).toMatchObject({ totalProducts: 0, publishedProducts: 0 });
  expect(await runVerify(t)).toMatchObject({
    status: "verified",
    processed: 1,
  });
});

it("counts the approved metric definitions across drafts, stock, offers and hidden categories", async () => {
  const { t, admin } = await fixture();
  const visible = await addCategory(t, "Visible");
  const hidden = await addCategory(t, "Hidden", false);

  const draft = await addProduct(
    t,
    visible,
    { isActive: false, stock: 0, isOffer: true },
    undefined,
  );
  await addProduct(t, visible, { stock: 5, isOffer: true });
  await addProduct(t, visible, { stock: 0, isOffer: true });
  const published = await addProduct(t, visible, {
    stock: 0,
    isOffer: false,
  });
  await addProduct(t, hidden, { stock: 0, isOffer: true });

  let result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 5,
    publishedProducts: 3,
    outOfStockProducts: 2,
    activeOffers: 2,
  });
  let bySlug = new Map(result.categories.map((c) => [c.slug, c]));
  expect(bySlug.get("visible")).toMatchObject({
    visible: true,
    totalProducts: 4,
    publishedProducts: 3,
  });
  expect(bySlug.get("hidden")).toMatchObject({
    visible: false,
    isActive: false,
    totalProducts: 1,
    publishedProducts: 0,
  });

  // Updating stock and offer state is transactional and reversible.
  await addProduct(t, visible, { stock: 5, isOffer: false }, published);
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 5,
    publishedProducts: 3,
    outOfStockProducts: 1,
    activeOffers: 2,
  });

  // Drafts stay counted only in total and their category total.
  await t.mutation(internal.catalog.deleteProduct, { id: draft });
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 4,
    publishedProducts: 3,
    outOfStockProducts: 1,
    activeOffers: 2,
  });
  bySlug = new Map(result.categories.map((c) => [c.slug, c]));
  expect(bySlug.get("visible")).toMatchObject({
    totalProducts: 3,
    publishedProducts: 3,
  });
});

it("tracks category visibility, pending sync and product moves", async () => {
  const { t, admin } = await fixture();
  const visible = await addCategory(t, "Visible");
  const other = await addCategory(t, "Other");
  const hidden = await addCategory(t, "Hidden", false);
  const offer = await addProduct(t, visible, {
    stock: 0,
    isOffer: true,
  });

  // Deactivating hides the category immediately and removes active offers,
  // while administrative publication counts remain until the sync worker runs.
  await t.mutation(internal.catalog.saveCategory, {
    id: visible,
    data: { name: "Visible", isActive: false, sortOrder: 1 },
  });
  let result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 1,
    outOfStockProducts: 1,
    activeOffers: 0,
  });
  let bySlug = new Map(result.categories.map((c) => [c.slug, c]));
  expect(bySlug.get("visible")).toMatchObject({
    visible: false,
    syncPending: true,
    totalProducts: 1,
    publishedProducts: 1,
  });

  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  });
  bySlug = new Map(result.categories.map((c) => [c.slug, c]));
  expect(bySlug.get("visible")).toMatchObject({
    visible: false,
    syncPending: false,
    totalProducts: 1,
    publishedProducts: 0,
  });

  // Reactivation republishes valid products, then restores active offers when
  // the final sync checkpoint makes the category visible again.
  await t.mutation(internal.catalog.saveCategory, {
    id: visible,
    data: { name: "Visible", isActive: true, sortOrder: 1 },
  });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 1,
    outOfStockProducts: 1,
    activeOffers: 1,
  });

  // Moving a published offer between visible and hidden categories updates
  // both category summaries and every global counter.
  await addProduct(t, other, { stock: 2, isOffer: true });
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 2,
    publishedProducts: 2,
    outOfStockProducts: 1,
    activeOffers: 2,
  });
  await addProduct(t, hidden, { stock: 2, isOffer: true }, offer);
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 2,
    publishedProducts: 1,
    outOfStockProducts: 0,
    activeOffers: 1,
  });
  bySlug = new Map(result.categories.map((c) => [c.slug, c]));
  expect(bySlug.get("visible")).toMatchObject({
    totalProducts: 0,
    publishedProducts: 0,
  });
  expect(bySlug.get("other")).toMatchObject({
    totalProducts: 1,
    publishedProducts: 1,
  });
  expect(bySlug.get("hidden")).toMatchObject({
    totalProducts: 1,
    publishedProducts: 0,
  });
});

it("covers admin create, quick commerce, unpublish and delete paths", async () => {
  const { t, admin } = await fixture();
  const category = await addCategory(t, "Visible");
  const draftId = await admin.mutation(api.products.createAdmin, {
    data: {
      categoryId: category,
      name: "Admin draft",
      description: "Fictional draft",
      price: 50,
      stock: 3,
      colors: [],
      isOffer: false,
    },
  });
  let result = await dashboard(admin);
  expect(result.metrics.totalProducts).toBe(1);
  expect(result.metrics.publishedProducts).toBe(0);

  const draft = await t.run(({ db }) => db.get("products", draftId));
  await admin.mutation(api.products.updateCommerceAdmin, {
    id: draftId,
    expectedUpdatedAt: draft!.updatedAt,
    stock: 0,
    isOffer: true,
    price: 60,
  });
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  });

  const updated = await t.run(({ db }) => db.get("products", draftId));
  await admin.mutation(api.products.deleteAdmin, {
    id: draftId,
    expectedUpdatedAt: updated!.updatedAt,
  });
  result = await dashboard(admin);
  expect(result.metrics.totalProducts).toBe(0);

  const liveId = await addProduct(t, category, {
    stock: 0,
    isOffer: true,
  });
  const live = await t.run(({ db }) => db.get("products", liveId));
  await admin.mutation(api.products.unpublishAdmin, {
    id: liveId,
    expectedUpdatedAt: live!.updatedAt,
  });
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 1,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  });
});

it("verifies consistent counters and detects drift before a bounded resumable rebuild", async () => {
  const { t, admin } = await fixture();
  const visible = await addCategory(t, "Visible");
  const hidden = await addCategory(t, "Hidden", false);
  await addProduct(t, visible, { stock: 0, isOffer: true });
  await addProduct(t, visible, { stock: 5, isOffer: false });
  await addProduct(t, visible, { isActive: false, stock: 1 });
  await addProduct(t, hidden, { isActive: false, stock: 0, isOffer: true });
  await addProduct(t, visible, { stock: 3, isOffer: true });

  expect(await runVerify(t)).toMatchObject({
    status: "verified",
    processed: 5,
  });

  // Simulate a privileged restore/direct edit that bypasses domain writers.
  const before = await dashboard(admin);
  await t.run(async ({ db }) => {
    const anyProduct = await db.query("products").first();
    expect(anyProduct).not.toBeNull();
    await db.patch(
      "catalogStats",
      (await db.query("catalogStats").first())!._id,
      {
        totalProducts: 99,
      },
    );
    await db.patch("products", anyProduct!._id, { stock: 4, isOffer: true });
  });
  expect(await runVerify(t, 1)).toMatchObject({
    status: "mismatch",
    reason: "GLOBAL_COUNTS",
  });
  const staleDashboard = await dashboard(admin);
  expect(staleDashboard.metrics.totalProducts).toBe(99);

  // A bounded rebuild restarts on concurrent live writes and converges.
  const begin = await t.mutation(
    internal.catalogMaintenance.rebuildStatsBegin,
    {},
  );
  expect(begin.status).toBe("running");
  const firstStep = await t.mutation(
    internal.catalogMaintenance.rebuildStatsStep,
    {
      limit: 2,
    },
  );
  expect(firstStep.status).toBe("running");
  expect((await admin.query(api.products.dashboardMetrics, {})).status).toBe(
    "stale",
  );

  const concurrentId = await addProduct(t, visible, {
    stock: 0,
    isOffer: true,
  });
  const concurrent = await t.run(({ db }) => db.get("products", concurrentId));
  await t.mutation(internal.catalog.saveProduct, {
    id: concurrentId,
    data: productData(visible, { stock: 7, isOffer: true }),
  });
  expect(concurrent?.isPublished).toBe(true);

  let state: { status: string } = firstStep;
  for (let attempt = 0; attempt < 200 && state.status !== "ready"; attempt++)
    state = await t.mutation(internal.catalogMaintenance.rebuildStatsStep, {
      limit: 2,
    });
  expect(state.status).toBe("ready");

  let result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 6,
    publishedProducts: 4,
    outOfStockProducts: 0,
    activeOffers: 3,
  });
  expect(before.metrics.totalProducts).toBe(5);
  expect(await runVerify(t)).toMatchObject({ status: "verified" });

  // Missing counters after a restore are stale until rebuilt, and live writes
  // fail safe instead of drifting further.
  await t.run(async ({ db }) => {
    for (const row of await db.query("catalogStats").take(2))
      await db.delete("catalogStats", row._id);
    for (const row of await db.query("categoryStats").take(120))
      await db.delete("categoryStats", row._id);
  });
  expect((await admin.query(api.products.dashboardMetrics, {})).status).toBe(
    "stale",
  );
  expect(
    await t.mutation(internal.catalogMaintenance.verifyStatsBegin, {}),
  ).toEqual({ status: "missing" });
  await addProduct(t, visible, { stock: 0, isOffer: false });
  expect((await admin.query(api.products.dashboardMetrics, {})).status).toBe(
    "stale",
  );

  await runRebuild(t, 2);
  result = await dashboard(admin);
  expect(result.metrics).toEqual({
    totalProducts: 7,
    publishedProducts: 5,
    outOfStockProducts: 1,
    activeOffers: 3,
  });
  expect(await runVerify(t)).toMatchObject({
    status: "verified",
    processed: 7,
  });
});

it("leaves counters exact across catalog maintenance and reports concurrent verification", async () => {
  const { t, admin } = await fixture();
  const visible = await addCategory(t, "Visible");
  await addProduct(t, visible, { stock: 0, isOffer: true });
  await addProduct(t, visible, { stock: 2, isOffer: false });
  const before = await dashboard(admin);

  const maintenance = internal.catalogMaintenance;
  await t.mutation(maintenance.begin, { operation: "verify" });
  let status: { stage: string; mode: string } = await t.query(
    maintenance.status,
    {},
  );
  for (let attempt = 0; attempt < 40 && status.stage !== "ready"; attempt++)
    status = await t.mutation(maintenance.step, {});
  expect(status.stage).toBe("ready");
  await t.mutation(maintenance.activate, {});
  expect((await dashboard(admin)).metrics).toEqual(before.metrics);
  expect(await runVerify(t)).toMatchObject({ status: "verified" });

  // A live write during verification makes the pass inconclusive, never wrong.
  const verify = await t.mutation(
    internal.catalogMaintenance.verifyStatsBegin,
    {},
  );
  expect(verify.status).toBe("running");
  await addProduct(t, visible, { stock: 4, isOffer: false });
  const step = await t.mutation(internal.catalogMaintenance.verifyStatsStep, {
    limit: 2,
  });
  expect(step).toMatchObject({ status: "inconclusive" });
  expect((await dashboard(admin)).metrics).toEqual({
    totalProducts: 3,
    publishedProducts: 3,
    outOfStockProducts: 1,
    activeOffers: 1,
  });
});
