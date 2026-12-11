import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { readMode, readWindow } from "../../convex/readState";
import schema from "../../convex/schema";
import { synchronize } from "../../convex/summaryProjection";

const modules = import.meta.glob("../../convex/**/*.ts");
const create = (bytesRead = 16 * 1024 * 1024) =>
  convexTest({ schema, modules, transactionLimits: { bytesRead } });
type Test = ReturnType<typeof create>;
const m = internal.catalogMaintenance;
const cat = { name: "Maintenance fixture", sortOrder: 1, isActive: true };

function input(categoryId: Id<"categories">, n: number) {
  return {
    categoryId,
    name: "Fixture tie",
    description: "Fictional audit product",
    price: n,
    stock: 1,
    colors: [],
    images: [
      {
        publicId: `fixture/${n}`,
        secureUrl: `https://fixture.invalid/${n}`,
        width: 1,
        height: 1,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    isActive: true,
    isOffer: true,
  };
}

async function seed(
  t: Test,
  n: number,
  order = Array.from({ length: n }, (_, i) => i),
) {
  await t.mutation(m.close, {});
  return t.run(async ({ db }) => {
    const category = await db.insert("categories", {
      ...cat,
      slug: "fixture",
      updatedAt: 1,
    });
    await db.insert("siteSettings", {
      key: "site",
      bannerTitle: "Audit fixture",
      updatedAt: 1,
    });
    const ids: Id<"products">[] = [];
    for (let i = 0; i < n; i++) {
      ids.push(
        await db.insert("products", {
          ...input(category, i),
          normalizedName: "fixture tie",
          slug: `fixture-${i}`,
          isPublished: true,
          createdAt: n - i,
          updatedAt: 1,
        }),
      );
    }
    for (const i of order) await synchronize(db, ids[i]);
    return { category, ids };
  });
}

function sources(t: Test) {
  return t.query(async ({ db }) => ({
    products: await db.query("products").take(128),
    categories: await db.query("categories").take(128),
    settings: await db.query("siteSettings").take(2),
  }));
}

function derived(t: Test) {
  return t.query(async ({ db }) => ({
    summaries: await db
      .query("productSummaries")
      .withIndex("by_creation_time")
      .take(128),
    grants: await db
      .query("publicationGrants")
      .withIndex("by_creation_time")
      .take(128),
  }));
}

async function until(t: Test, stage: string) {
  let state = await t.query(m.status, {});
  for (let n = 0; n < 80; n++) {
    if (state.stage === stage) return state;
    if (state.stage === "failed" || state.stage === "ready") break;
    state = await t.mutation(m.step, {});
  }
  throw Error(`Expected ${stage}, stopped at ${JSON.stringify(state)}`);
}

describe("manual catalog maintenance", { timeout: 15_000 }, () => {
  it("closes reads on missing state; blocks every application writer while closed, including an interrupted worker", async () => {
    const t = create();
    expect(await t.query(m.status, {})).toEqual({
      stage: "missing",
      mode: "closed",
    });
    expect(await t.mutation(m.step, {})).toEqual({
      stage: "missing",
      mode: "closed",
    });
    await expect(t.mutation(m.activate, {})).rejects.toThrow(
      /CATALOG_NOT_VERIFIED/,
    );
    const ops = internal.catalog;
    const category = await t.mutation(ops.saveCategory, { data: cat });
    const data = input(category, 1);
    const id = await t.mutation(ops.saveProduct, { data });
    expect(await t.query(api.products.getByIds, { ids: [id] })).toEqual([]);
    await t.mutation(m.close, {});
    await t.run(({ db }) =>
      db.patch("categories", category, { isActive: false, syncCursor: null }),
    );
    const before = await sources(t);
    for (const call of [
      () => t.mutation(ops.saveProduct, { id, data }),
      () => t.mutation(ops.deleteProduct, { id }),
      () => t.mutation(ops.saveCategory, { id: category, data: cat }),
      () => t.mutation(ops.deleteCategory, { id: category }),
      () => t.mutation(ops.saveSettings, { data: {} }),
      () => t.mutation(ops.syncCategory, { id: category }),
    ])
      await expect(call()).rejects.toThrow(/CATALOG_MAINTENANCE/);
    await t.mutation(m.begin, { operation: "verify" });
    await until(t, "ready");
    await expect(
      t.mutation(ops.syncCategory, { id: category }),
    ).rejects.toThrow(/CATALOG_MAINTENANCE/);
    expect(await sources(t)).toEqual(before);
    await t.mutation(m.activate, {});
    expect(await t.query(api.products.getByIds, { ids: [id] })).toEqual([]);
    await t.mutation(ops.syncCategory, { id: category });
    const after = await sources(t);
    expect(after.categories[0].syncCursor).toBeUndefined();
    expect(after.products[0].isPublished).toBe(false);
    expect((await derived(t)).grants).toEqual([]);
  });

  it("refuses ambiguous singleton state, even if both competing rows claim to serve", async () => {
    const t = create();
    await t.run(async ({ db }) => {
      await db.insert("catalogReadState", { stage: "compact" });
      await db.insert("catalogReadState", { stage: "source" });
    });
    expect(await t.query(m.status, {})).toEqual({
      stage: "duplicate",
      mode: "closed",
    });
    expect(await t.query(({ db }) => readWindow(db))).toBeNull();
    await expect(
      t.mutation(internal.catalog.saveSettings, { data: {} }),
    ).rejects.toThrow(/CATALOG_MAINTENANCE/);
    for (const call of [
      () => t.mutation(m.step, {}),
      () => t.mutation(m.close, {}),
      () => t.mutation(m.begin, { operation: "rebuild" }),
      () => t.mutation(m.activate, {}),
      () => t.mutation(m.rollback, {}),
    ])
      await expect(call()).rejects.toThrow(/DUPLICATE_CATALOG_STATE/);
  });

  it("drains only derived tables, checkpoints an interrupted batch atomically and rebuilds in canonical creation order", async () => {
    const t = create();
    const n = 35;
    const { ids } = await seed(
      t,
      n,
      Array.from({ length: n }, (_, i) => n - 1 - i),
    );
    const before = await sources(t);
    const original = await derived(t);
    expect(original.summaries.map((s) => s.productId)).toEqual(
      [...ids].reverse(),
    );
    await t.mutation(m.begin, { operation: "rebuild" });
    await t.mutation(m.step, {});
    const half = await derived(t);
    expect(n - half.grants.length).toBeGreaterThan(0);
    expect(n - half.grants.length).toBeLessThanOrEqual(32);
    expect(half.summaries).toEqual(original.summaries);
    await until(t, "backfill");
    expect(await derived(t)).toEqual({ grants: [], summaries: [] });
    const checkpoint = await t.mutation(m.step, {});
    expect(checkpoint.stage).toBe("backfill");
    expect(checkpoint.cursor).toBeTruthy();
    expect(checkpoint.counts?.rebuilt).toBeGreaterThan(0);
    expect(checkpoint.counts?.rebuilt).toBeLessThanOrEqual(32);
    expect(await t.mutation(m.begin, { operation: "rebuild" })).toEqual(
      checkpoint,
    );
    await expect(t.mutation(m.begin, { operation: "verify" })).rejects.toThrow(
      /BUSY/,
    );
    await expect(t.mutation(m.activate, {})).rejects.toThrow(/NOT_VERIFIED/);
    const partial = await derived(t);
    await expect(
      t.run(async (ctx) => {
        const staged = await ctx.runMutation(m.step, {});
        expect(staged.counts!.rebuilt).toBeGreaterThan(
          checkpoint.counts!.rebuilt,
        );
        throw Error("fixture abort after checkpoint");
      }),
    ).rejects.toThrow(/fixture abort after checkpoint/);
    expect(await t.query(m.status, {})).toEqual(checkpoint);
    expect(await derived(t)).toEqual(partial);
    const ready = await until(t, "ready");
    expect(ready.counts).toMatchObject({
      rebuilt: n,
      products: n,
      summaries: n,
      grants: n,
      issues: 0,
    });
    expect(await t.mutation(m.step, {})).toEqual(ready);
    expect(await t.query(({ db }) => readMode(db))).toBe("closed");
    const rebuilt = await derived(t);
    expect(rebuilt.summaries.map((s) => s.productId)).toEqual(ids);
    expect(
      rebuilt.summaries.every(
        (s) => !original.summaries.some((old) => old._id === s._id),
      ),
    ).toBe(true);
    expect(await sources(t)).toEqual(before);
  });

  it("resumes within a bounded page when joined reads need extra headroom", async () => {
    const t = create(10 * 1024 * 1024);
    await seed(t, 7);
    const before = await derived(t);
    await t.mutation(m.begin, { operation: "verify" });
    const part = await t.mutation(m.step, {});
    expect(part).toMatchObject({
      stage: "verify-products",
      offset: 2,
      counts: { products: 2 },
    });
    expect(await t.mutation(m.begin, { operation: "verify" })).toEqual(part);
    let progress = part;
    for (let n = 0; n < 24 && progress.stage !== "ready"; n++) {
      progress = await t.run(async (ctx) => {
        const next = await ctx.runMutation(m.step, {});
        // Equal document snapshots would miss a redundant same-body rewrite.
        const metrics = await ctx.meta.getTransactionMetrics();
        expect(metrics.documentsWritten.used).toBe(1);
        return next;
      });
    }
    expect(progress.stage).toBe("ready");
    expect(progress.counts).toMatchObject({
      rebuilt: 0,
      products: 7,
      summaries: 7,
      grants: 7,
      issues: 0,
    });
    expect(await derived(t)).toEqual(before);
  });

  it.each([
    ["missing-summary", "MISSING_SUMMARY"],
    ["missing-grant", "PROJECTION_OR_GRANT"],
    ["source-edit", "PROJECTION_OR_GRANT"],
    ["wrong-binding", "PROJECTION_OR_GRANT"],
    ["wrong-digest", "PROJECTION_OR_GRANT"],
    ["duplicate-summary", "DUPLICATE_SUMMARY"],
    ["duplicate-grant", "DUPLICATE_GRANT"],
    ["orphan-summary", "ORPHAN_SUMMARY"],
    ["orphan-grant", "ORPHAN_GRANT"],
  ])(
    "finishes the read-only audit of %s without accidentally serving",
    async (fault, code) => {
      const t = create();
      const { ids } = await seed(t, 2);
      const {
        summaries: [s0, s1],
        grants: [g0, g1],
      } = await derived(t);
      await t.run(async ({ db }) => {
        switch (fault) {
          case "missing-summary":
            return db.delete("productSummaries", s0._id);
          case "missing-grant":
            return db.delete("publicationGrants", g0._id);
          case "source-edit":
            return db.patch("products", ids[0], { price: 297 });
          case "wrong-binding":
            return db.patch("publicationGrants", g0._id, { summaryId: s1._id });
          case "wrong-digest":
            return db.patch("publicationGrants", g0._id, {
              digest: "fixture-corruption",
            });
          case "duplicate-summary":
            return db.patch("productSummaries", s1._id, { productId: ids[0] });
          case "duplicate-grant":
            return db.patch("publicationGrants", g1._id, { productId: ids[0] });
          case "orphan-summary":
            await db.delete("products", ids[1]);
            return db.delete("publicationGrants", g1._id);
          case "orphan-grant":
            await db.delete("products", ids[1]);
            return db.delete("productSummaries", s1._id);
          default:
            throw Error("Unknown fixture fault");
        }
      });
      const before = await derived(t);
      const canonical = await sources(t);
      await t.mutation(m.begin, { operation: "verify" });
      const failed = await until(t, "failed");
      expect(failed.mode).toBe("closed");
      expect(failed.firstIssue).toEqual({
        code,
        productId: fault.startsWith("orphan") ? ids[1] : ids[0],
      });
      expect(failed.counts).toMatchObject({
        products: canonical.products.length,
        summaries: before.summaries.length,
        grants: before.grants.length,
      });
      expect(failed.counts!.issues).toBeGreaterThan(0);
      expect(await t.mutation(m.step, {})).toEqual(failed);
      expect(await t.mutation(m.begin, { operation: "verify" })).toEqual(
        failed,
      );
      await expect(t.mutation(m.activate, {})).rejects.toThrow(/NOT_VERIFIED/);
      expect(await derived(t)).toEqual(before);
      expect(await sources(t)).toEqual(canonical);
      await t.mutation(m.begin, { operation: "rebuild" });
      expect((await until(t, "ready")).counts).toMatchObject({
        products: canonical.products.length,
        summaries: canonical.products.length,
        grants: canonical.products.length,
        issues: 0,
      });
      expect(await sources(t)).toEqual(canonical);
    },
  );

  it("rejects a logically exact restore whose search tie order reverses only at a page boundary", async () => {
    const t = create();
    const order = Array.from({ length: 34 }, (_, i) => i);
    [order[31], order[32]] = [32, 31];
    const { ids } = await seed(t, 34, order);
    await t.mutation(m.begin, { operation: "verify" });
    await until(t, "verify-summaries");
    const first = await t.mutation(m.step, {});
    expect(first).toMatchObject({
      stage: "verify-summaries",
      counts: { products: 34, summaries: 32, issues: 0 },
    });
    expect((await until(t, "failed")).firstIssue).toEqual({
      code: "CREATION_ORDER",
      productId: ids[31],
    });
    await expect(t.mutation(m.activate, {})).rejects.toThrow(/NOT_VERIFIED/);
    await t.mutation(m.begin, { operation: "rebuild" });
    await until(t, "ready");
    expect((await derived(t)).summaries.map((s) => s.productId)).toEqual(ids);
  });

  it("preserves intentional unpublication and reports invalid or hidden sources without rewriting them", async () => {
    const t = create();
    const { ids } = await seed(t, 6, []);
    await t.run(async ({ db }) => {
      const hidden = await db.insert("categories", {
        ...cat,
        slug: "hidden",
        isActive: false,
        updatedAt: 1,
      });
      const pending = await db.insert("categories", {
        ...cat,
        slug: "pending",
        syncCursor: null,
        updatedAt: 1,
      });
      const missing = await db.insert("categories", {
        ...cat,
        slug: "gone",
        updatedAt: 1,
      });
      await db.delete("categories", missing);
      await db.patch("products", ids[1], { price: -1 });
      await db.patch("products", ids[2], { categoryId: missing });
      await db.patch("products", ids[3], { categoryId: hidden });
      await db.patch("products", ids[4], { isPublished: false });
      await db.patch("products", ids[5], { categoryId: pending });
    });
    const before = await sources(t);
    await t.mutation(m.begin, { operation: "rebuild" });
    const ready = await until(t, "ready");
    expect(ready.counts).toMatchObject({
      products: 6,
      summaries: 6,
      grants: 4,
      issues: 0,
      invalidPublished: 1,
      missingCategory: 1,
      hiddenCategory: 1,
    });
    expect(ready.firstWarning).toEqual({
      code: "invalidPublished",
      productId: ids[1],
    });
    expect(await sources(t)).toEqual(before);
    await t.mutation(m.activate, {});
    expect(
      (await t.query(api.products.getByIds, { ids })).map((card) => card.id),
    ).toEqual([ids[0]]);
  });

  it("rolls back mid-rebuild to real source reads; stale calls cannot restore a discarded approval or reuse its generation", async () => {
    const t = create();
    const { ids } = await seed(t, 3);
    await t.mutation(m.begin, { operation: "verify" });
    await until(t, "ready");
    await t.mutation(m.activate, {});
    const original = await t.query(({ db }) => readWindow(db));
    await t.mutation(m.activate, {});
    expect(await t.query(({ db }) => readWindow(db))).toEqual(original);
    await t.mutation(m.begin, { operation: "rebuild" });
    await until(t, "backfill");
    expect(await derived(t)).toEqual({ grants: [], summaries: [] });
    await t.mutation(m.rollback, {});
    const fallback = await t.query(({ db }) => readWindow(db));
    expect(fallback?.mode).toBe("source");
    expect(fallback?.generation).not.toBe(original?.generation);
    await t.mutation(m.rollback, {});
    expect(await t.query(({ db }) => readWindow(db))).toEqual(fallback);
    expect(await t.mutation(m.step, {})).toEqual({
      stage: "source",
      mode: "source",
    });
    await expect(t.mutation(m.activate, {})).rejects.toThrow(/NOT_VERIFIED/);
    expect(
      (
        await t.query(api.products.listLatest, {
          paginationOpts: { cursor: null, numItems: 20 },
        })
      ).page.map((card) => card.id),
    ).toEqual([...ids].reverse());
    await t.mutation(m.begin, { operation: "rebuild" });
    await until(t, "ready");
    await t.mutation(m.close, {});
    expect(await t.mutation(m.step, {})).toEqual({
      stage: "closed",
      mode: "closed",
    });
    await expect(t.mutation(m.activate, {})).rejects.toThrow(/NOT_VERIFIED/);
    await t.mutation(m.begin, { operation: "verify" });
    await until(t, "ready");
    await t.mutation(m.activate, {});
    const reopened = await t.query(({ db }) => readWindow(db));
    expect(reopened?.generation).not.toBe(original?.generation);
    const { continueCursor: oldCursor } = await t.query(
      api.products.listLatest,
      {
        paginationOpts: { numItems: 1, cursor: null },
      },
    );
    await t.mutation(m.begin, { operation: "rebuild" });
    await until(t, "ready");
    await t.mutation(m.activate, {});
    expect((await t.query(({ db }) => readWindow(db)))?.generation).not.toBe(
      reopened?.generation,
    );
    for (const paginationOpts of [
      { numItems: 1, cursor: oldCursor },
      { numItems: 1, cursor: null, endCursor: oldCursor },
    ]) {
      await expect(
        t.query(api.products.listLatest, { paginationOpts }),
      ).rejects.toThrow(/INVALID_CURSOR/);
    }
  });
});
