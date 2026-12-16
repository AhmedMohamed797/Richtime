import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, DatabaseWriter } from "./_generated/server";
import { isVisibleCategory } from "./catalogVisibility";

export const CATEGORY_LIMIT = 100;
export const DEFAULT_PAGE_SIZE = 64;
export const MAX_PAGE_SIZE = 128;

export type ProductCounterState = Pick<
  Doc<"products">,
  "categoryId" | "isPublished" | "stock" | "isOffer"
>;

export type CatalogCounts = {
  totalProducts: number;
  publishedProducts: number;
  outOfStockProducts: number;
  activeOffers: number;
};

export type CategoryCounts = {
  totalProducts: number;
  publishedProducts: number;
  publishedOffers: number;
};

type CategoryCounterState = Pick<
  Doc<"categories">,
  "isActive" | "syncCursor" | "slug"
>;

type StatsSnapshot = CatalogCounts & {
  _id: Id<"catalogStats">;
  status: "ready" | "stale" | "rebuilding";
  revision: number;
};

type TaskCategory = CategoryCounts & { categoryId: Id<"categories"> };

export function emptyCatalogCounts(): CatalogCounts {
  return {
    totalProducts: 0,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  };
}

export function emptyCategoryCounts(): CategoryCounts {
  return { totalProducts: 0, publishedProducts: 0, publishedOffers: 0 };
}

export function catalogContribution(
  product: ProductCounterState,
  categoryVisible: boolean,
): CatalogCounts {
  return {
    totalProducts: 1,
    publishedProducts: product.isPublished ? 1 : 0,
    outOfStockProducts: product.isPublished && product.stock <= 0 ? 1 : 0,
    activeOffers:
      product.isPublished && product.isOffer && categoryVisible ? 1 : 0,
  };
}

export function categoryContribution(
  product: ProductCounterState,
): CategoryCounts {
  return {
    totalProducts: 1,
    publishedProducts: product.isPublished ? 1 : 0,
    publishedOffers: product.isPublished && product.isOffer ? 1 : 0,
  };
}

function addCatalogCounts(target: CatalogCounts, delta: CatalogCounts) {
  target.totalProducts += delta.totalProducts;
  target.publishedProducts += delta.publishedProducts;
  target.outOfStockProducts += delta.outOfStockProducts;
  target.activeOffers += delta.activeOffers;
}

function addCategoryCounts(target: CategoryCounts, delta: CategoryCounts) {
  target.totalProducts += delta.totalProducts;
  target.publishedProducts += delta.publishedProducts;
  target.publishedOffers += delta.publishedOffers;
}

export async function getCatalogStats(
  db: Pick<DatabaseReader, "query">,
): Promise<Doc<"catalogStats"> | null> {
  const rows = await db.query("catalogStats").take(2);
  if (rows.length > 1)
    throw new ConvexError({ code: "DUPLICATE_CATALOG_STATS" });
  return rows[0] ?? null;
}

export async function getCategoryStats(
  db: Pick<DatabaseReader, "query">,
  categoryId: Id<"categories">,
): Promise<Doc<"categoryStats"> | null> {
  const rows = await db
    .query("categoryStats")
    .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
    .take(2);
  if (rows.length > 1)
    throw new ConvexError({ code: "DUPLICATE_CATEGORY_STATS" });
  return rows[0] ?? null;
}

async function getStatsTask(db: Pick<DatabaseReader, "query">) {
  const rows = await db.query("catalogStatsTask").take(2);
  if (rows.length > 1) throw new ConvexError({ code: "DUPLICATE_STATS_TASK" });
  return rows[0] ?? null;
}

async function markStatsStale(
  db: DatabaseWriter,
  stats: StatsSnapshot | null,
): Promise<void> {
  const now = Date.now();
  if (!stats) {
    await db.insert("catalogStats", {
      key: "catalog",
      status: "stale",
      revision: 0,
      ...emptyCatalogCounts(),
      updatedAt: now,
    });
    return;
  }
  if (stats.status === "stale") return;
  if (stats.status === "rebuilding") {
    await db.patch("catalogStats", stats._id, {
      revision: stats.revision + 1,
      updatedAt: now,
    });
    return;
  }
  await db.patch("catalogStats", stats._id, {
    status: "stale",
    updatedAt: now,
  });
}

// Must be called before the products/categories write it accompanies so the
// freshness probe observes the pre-write table. Mutations are serialized, so
// the delta and the write commit or abort atomically.
async function statsForWrite(
  db: DatabaseWriter,
): Promise<
  | { mode: "ready"; stats: StatsSnapshot }
  | { mode: "skip"; reason: "stale" | "rebuilding" }
> {
  const now = Date.now();
  let stats = await getCatalogStats(db);
  if (!stats) {
    const anyProduct = await db.query("products").first();
    let readyCategories: Doc<"categories">[] | null = null;
    if (!anyProduct) {
      const orphanCounters = await db.query("categoryStats").take(1);
      if (orphanCounters.length === 0)
        readyCategories = await readCategories(db);
    }
    const values = {
      key: "catalog" as const,
      status: readyCategories ? ("ready" as const) : ("stale" as const),
      revision: 0,
      ...emptyCatalogCounts(),
      updatedAt: now,
    };
    const id = await db.insert("catalogStats", values);
    stats = { _id: id, _creationTime: now, ...values };
    if (readyCategories) {
      for (const category of readyCategories) {
        await db.insert("categoryStats", {
          categoryId: category._id,
          ...emptyCategoryCounts(),
          updatedAt: now,
        });
      }
    }
  }
  if (stats.status === "stale") return { mode: "skip", reason: "stale" };
  if (stats.status === "rebuilding") {
    await db.patch("catalogStats", stats._id, {
      revision: stats.revision + 1,
      updatedAt: now,
    });
    return { mode: "skip", reason: "rebuilding" };
  }
  return { mode: "ready", stats };
}

async function ensureCategoryStatsRow(
  db: DatabaseWriter,
  categoryId: Id<"categories">,
  now: number,
): Promise<Doc<"categoryStats"> | "missing-products" | null> {
  const existing = await getCategoryStats(db, categoryId);
  if (existing) return existing;
  const hasProducts = await db
    .query("products")
    .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
    .first();
  if (hasProducts) return "missing-products";
  const values = {
    categoryId,
    ...emptyCategoryCounts(),
    updatedAt: now,
  };
  const id = await db.insert("categoryStats", values);
  return { _id: id, _creationTime: now, ...values };
}

// Applies the exact difference between two product states to the singleton
// catalog counters and to the affected categories' counters.
export async function applyProductChange(
  db: DatabaseWriter,
  previous: ProductCounterState | null,
  next: ProductCounterState | null,
): Promise<void> {
  if (!previous && !next) return;
  const state = await statsForWrite(db);
  if (state.mode !== "ready") return;
  const now = Date.now();
  const categoryIds = new Set<Id<"categories">>();
  if (previous) categoryIds.add(previous.categoryId);
  if (next) categoryIds.add(next.categoryId);

  const visibility = new Map<string, boolean>();
  for (const categoryId of categoryIds) {
    const category = await db.get("categories", categoryId);
    if (!category) {
      await markStatsStale(db, state.stats);
      return;
    }
    visibility.set(categoryId, isVisibleCategory(category));
  }

  const rows = new Map<string, Doc<"categoryStats">>();
  for (const categoryId of categoryIds) {
    const row = await ensureCategoryStatsRow(db, categoryId, now);
    if (row === "missing-products") {
      await markStatsStale(db, state.stats);
      return;
    }
    if (row) rows.set(categoryId, row);
  }

  const catalogDelta = emptyCatalogCounts();
  if (previous) {
    const contribution = catalogContribution(
      previous,
      visibility.get(previous.categoryId) ?? false,
    );
    addCatalogCounts(catalogDelta, {
      totalProducts: -contribution.totalProducts,
      publishedProducts: -contribution.publishedProducts,
      outOfStockProducts: -contribution.outOfStockProducts,
      activeOffers: -contribution.activeOffers,
    });
  }
  if (next) {
    addCatalogCounts(
      catalogDelta,
      catalogContribution(next, visibility.get(next.categoryId) ?? false),
    );
  }

  const categoryDeltas = new Map<string, CategoryCounts>();
  const accumulateCategory = (product: ProductCounterState, sign: 1 | -1) => {
    const contribution = categoryContribution(product);
    const current =
      categoryDeltas.get(product.categoryId) ?? emptyCategoryCounts();
    addCategoryCounts(current, {
      totalProducts: sign * contribution.totalProducts,
      publishedProducts: sign * contribution.publishedProducts,
      publishedOffers: sign * contribution.publishedOffers,
    });
    categoryDeltas.set(product.categoryId, current);
  };
  if (previous) accumulateCategory(previous, -1);
  if (next) accumulateCategory(next, 1);

  const nextTotals: CatalogCounts = {
    totalProducts: state.stats.totalProducts + catalogDelta.totalProducts,
    publishedProducts:
      state.stats.publishedProducts + catalogDelta.publishedProducts,
    outOfStockProducts:
      state.stats.outOfStockProducts + catalogDelta.outOfStockProducts,
    activeOffers: state.stats.activeOffers + catalogDelta.activeOffers,
  };
  if (
    nextTotals.totalProducts < 0 ||
    nextTotals.publishedProducts < 0 ||
    nextTotals.outOfStockProducts < 0 ||
    nextTotals.activeOffers < 0
  ) {
    await markStatsStale(db, state.stats);
    return;
  }

  const categoryUpdates: Array<{
    row: Doc<"categoryStats">;
    next: CategoryCounts;
  }> = [];
  for (const [categoryId, delta] of categoryDeltas) {
    const row = rows.get(categoryId);
    if (!row) continue;
    const nextCounts: CategoryCounts = {
      totalProducts: row.totalProducts + delta.totalProducts,
      publishedProducts: row.publishedProducts + delta.publishedProducts,
      publishedOffers: row.publishedOffers + delta.publishedOffers,
    };
    if (
      nextCounts.totalProducts < 0 ||
      nextCounts.publishedProducts < 0 ||
      nextCounts.publishedOffers < 0
    ) {
      await markStatsStale(db, state.stats);
      return;
    }
    if (
      nextCounts.totalProducts === row.totalProducts &&
      nextCounts.publishedProducts === row.publishedProducts &&
      nextCounts.publishedOffers === row.publishedOffers
    )
      continue;
    categoryUpdates.push({ row, next: nextCounts });
  }

  const catalogChanged =
    nextTotals.totalProducts !== state.stats.totalProducts ||
    nextTotals.publishedProducts !== state.stats.publishedProducts ||
    nextTotals.outOfStockProducts !== state.stats.outOfStockProducts ||
    nextTotals.activeOffers !== state.stats.activeOffers;

  for (const update of categoryUpdates) {
    await db.patch("categoryStats", update.row._id, {
      ...update.next,
      updatedAt: now,
    });
  }
  if (catalogChanged) {
    await db.patch("catalogStats", state.stats._id, {
      ...nextTotals,
      revision: state.stats.revision + 1,
      updatedAt: now,
    });
  }
}

export async function recordCategoryCreated(
  db: DatabaseWriter,
  categoryId: Id<"categories">,
): Promise<void> {
  const state = await statsForWrite(db);
  if (state.mode !== "ready") return;
  const now = Date.now();
  const existing = await getCategoryStats(db, categoryId);
  if (existing) {
    if (
      existing.totalProducts !== 0 ||
      existing.publishedProducts !== 0 ||
      existing.publishedOffers !== 0
    )
      await markStatsStale(db, state.stats);
    return;
  }
  await db.insert("categoryStats", {
    categoryId,
    ...emptyCategoryCounts(),
    updatedAt: now,
  });
}

export async function recordCategoryUpdated(
  db: DatabaseWriter,
  previous: CategoryCounterState,
  next: CategoryCounterState & { _id: Id<"categories"> },
): Promise<void> {
  const state = await statsForWrite(db);
  if (state.mode !== "ready") return;
  const previousVisible = isVisibleCategory(previous);
  const nextVisible = isVisibleCategory(next);
  if (previousVisible === nextVisible) return;
  const now = Date.now();
  const row = await ensureCategoryStatsRow(db, next._id, now);
  if (row === "missing-products") {
    await markStatsStale(db, state.stats);
    return;
  }
  if (!row) return;
  const delta = nextVisible ? row.publishedOffers : -row.publishedOffers;
  if (delta === 0) return;
  const activeOffers = state.stats.activeOffers + delta;
  if (activeOffers < 0) {
    await markStatsStale(db, state.stats);
    return;
  }
  await db.patch("catalogStats", state.stats._id, {
    activeOffers,
    revision: state.stats.revision + 1,
    updatedAt: now,
  });
}

export async function recordCategoryDeleted(
  db: DatabaseWriter,
  previous: CategoryCounterState & { _id: Id<"categories"> },
): Promise<void> {
  const state = await statsForWrite(db);
  if (state.mode !== "ready") return;
  const row = await getCategoryStats(db, previous._id);
  if (!row) {
    const hasProducts = await db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", previous._id))
      .first();
    if (hasProducts) await markStatsStale(db, state.stats);
    return;
  }
  if (
    row.totalProducts !== 0 ||
    row.publishedProducts !== 0 ||
    row.publishedOffers !== 0
  ) {
    await markStatsStale(db, state.stats);
    return;
  }
  await db.delete("categoryStats", row._id);
}

function normalizeLimit(limit: number | undefined): number {
  if (limit === undefined) return DEFAULT_PAGE_SIZE;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE)
    throw new ConvexError({ code: "STATS_PAGE_LIMIT" });
  return limit;
}

async function readCategories(
  db: Pick<DatabaseReader, "query">,
): Promise<Doc<"categories">[]> {
  const categories = await db.query("categories").take(CATEGORY_LIMIT + 1);
  if (categories.length > CATEGORY_LIMIT)
    throw new ConvexError({ code: "CATEGORY_LIMIT" });
  return categories;
}

export async function rebuildStatsBegin(db: DatabaseWriter) {
  const existing = await getStatsTask(db);
  if (existing) {
    if (existing.mode === "rebuild")
      return {
        status: "running" as const,
        processed: existing.processed,
        cursor: existing.cursor,
      };
    throw new ConvexError({ code: "STATS_TASK_BUSY" });
  }
  const now = Date.now();
  let stats = await getCatalogStats(db);
  if (!stats) {
    const values = {
      key: "catalog" as const,
      status: "rebuilding" as const,
      revision: 0,
      ...emptyCatalogCounts(),
      updatedAt: now,
    };
    const id = await db.insert("catalogStats", values);
    stats = { _id: id, _creationTime: now, ...values };
  } else {
    await db.patch("catalogStats", stats._id, {
      status: "rebuilding",
      updatedAt: now,
    });
  }
  const oldRows = await db.query("categoryStats").take(CATEGORY_LIMIT + 1);
  if (oldRows.length > CATEGORY_LIMIT)
    throw new ConvexError({ code: "CATEGORY_LIMIT" });
  for (const row of oldRows) await db.delete("categoryStats", row._id);
  await db.insert("catalogStatsTask", {
    key: "stats",
    mode: "rebuild",
    cursor: null,
    startRevision: stats.revision,
    processed: 0,
    totals: emptyCatalogCounts(),
    categories: [],
    updatedAt: now,
  });
  return { status: "running" as const, processed: 0, cursor: null };
}

export async function rebuildStatsStep(
  db: DatabaseWriter,
  requestedLimit?: number,
) {
  const limit = normalizeLimit(requestedLimit);
  const task = await getStatsTask(db);
  if (!task || task.mode !== "rebuild")
    throw new ConvexError({ code: "STATS_REBUILD_IDLE" });
  const stats = await getCatalogStats(db);
  if (!stats || stats.status !== "rebuilding")
    throw new ConvexError({ code: "STATS_REBUILD_STATE" });
  const now = Date.now();
  let cursor = task.cursor;
  let startRevision = task.startRevision;
  let processed = task.processed;
  let totals: CatalogCounts = { ...task.totals };
  let categoryMap = new Map<string, TaskCategory>();
  for (const row of task.categories)
    categoryMap.set(row.categoryId, { ...row });
  if (stats.revision !== startRevision) {
    // A live product/category write occurred during the pass. Our accumulated
    // rows were observed against a moving catalog, so discard and restart.
    cursor = null;
    startRevision = stats.revision;
    processed = 0;
    totals = emptyCatalogCounts();
    categoryMap = new Map();
  }
  const categories = await readCategories(db);
  const categoryById = new Map(categories.map((c) => [c._id as string, c]));
  const page = await db
    .query("products")
    .withIndex("by_creation_time")
    .order("asc")
    .paginate({
      cursor,
      numItems: limit,
      maximumRowsRead: limit,
      maximumBytesRead: 512 * 1024,
    });
  for (const product of page.page) {
    const category = categoryById.get(product.categoryId);
    addCatalogCounts(
      totals,
      catalogContribution(
        product,
        Boolean(category) && isVisibleCategory(category ?? null),
      ),
    );
    const contribution = categoryContribution(product);
    const current = categoryMap.get(product.categoryId) ?? {
      categoryId: product.categoryId,
      ...emptyCategoryCounts(),
    };
    addCategoryCounts(current, contribution);
    categoryMap.set(product.categoryId, current);
    processed++;
  }
  if (!page.isDone) {
    await db.patch("catalogStatsTask", task._id, {
      cursor: page.continueCursor,
      startRevision,
      processed,
      totals,
      categories: [...categoryMap.values()],
      updatedAt: now,
    });
    return {
      status: "running" as const,
      processed,
      cursor: page.continueCursor,
    };
  }
  await db.patch("catalogStats", stats._id, {
    status: "ready",
    ...totals,
    revision: stats.revision + 1,
    updatedAt: now,
  });
  for (const category of categories) {
    const computed = categoryMap.get(category._id);
    const counts = computed ?? emptyCategoryCounts();
    await db.insert("categoryStats", {
      categoryId: category._id,
      totalProducts: counts.totalProducts,
      publishedProducts: counts.publishedProducts,
      publishedOffers: counts.publishedOffers,
      updatedAt: now,
    });
  }
  await db.delete("catalogStatsTask", task._id);
  return {
    status: "ready" as const,
    processed,
    totals,
    categories: categories.length,
  };
}

export async function verifyStatsBegin(db: DatabaseWriter) {
  const existing = await getStatsTask(db);
  if (existing) {
    if (existing.mode === "verify")
      return {
        status: "running" as const,
        processed: existing.processed,
        cursor: existing.cursor,
      };
    throw new ConvexError({ code: "STATS_TASK_BUSY" });
  }
  const stats = await getCatalogStats(db);
  if (!stats) return { status: "missing" as const };
  await db.insert("catalogStatsTask", {
    key: "stats",
    mode: "verify",
    cursor: null,
    startRevision: stats.revision,
    processed: 0,
    totals: emptyCatalogCounts(),
    categories: [],
    updatedAt: Date.now(),
  });
  return { status: "running" as const, processed: 0, cursor: null };
}

export async function verifyStatsStep(
  db: DatabaseWriter,
  requestedLimit?: number,
) {
  const limit = normalizeLimit(requestedLimit);
  const task = await getStatsTask(db);
  if (!task || task.mode !== "verify")
    throw new ConvexError({ code: "STATS_VERIFY_IDLE" });
  const stats = await getCatalogStats(db);
  if (!stats) {
    await db.delete("catalogStatsTask", task._id);
    return {
      status: "mismatch" as const,
      reason: "STATS_MISSING",
      processed: task.processed,
    };
  }
  if (stats.revision !== task.startRevision) {
    await db.delete("catalogStatsTask", task._id);
    return { status: "inconclusive" as const, processed: task.processed };
  }
  const now = Date.now();
  let processed = task.processed;
  const totals: CatalogCounts = { ...task.totals };
  const categoryMap = new Map<string, TaskCategory>();
  for (const row of task.categories)
    categoryMap.set(row.categoryId, { ...row });
  const categories = await readCategories(db);
  const categoryById = new Map(categories.map((c) => [c._id as string, c]));
  const page = await db
    .query("products")
    .withIndex("by_creation_time")
    .order("asc")
    .paginate({
      cursor: task.cursor,
      numItems: limit,
      maximumRowsRead: limit,
      maximumBytesRead: 512 * 1024,
    });
  for (const product of page.page) {
    const category = categoryById.get(product.categoryId);
    addCatalogCounts(
      totals,
      catalogContribution(
        product,
        Boolean(category) && isVisibleCategory(category ?? null),
      ),
    );
    const contribution = categoryContribution(product);
    const current = categoryMap.get(product.categoryId) ?? {
      categoryId: product.categoryId,
      ...emptyCategoryCounts(),
    };
    addCategoryCounts(current, contribution);
    categoryMap.set(product.categoryId, current);
    processed++;
  }
  if (!page.isDone) {
    await db.patch("catalogStatsTask", task._id, {
      cursor: page.continueCursor,
      processed,
      totals,
      categories: [...categoryMap.values()],
      updatedAt: now,
    });
    return {
      status: "running" as const,
      processed,
      cursor: page.continueCursor,
    };
  }
  let reason: string | null = null;
  if (stats.status !== "ready") reason = "STATUS_NOT_READY";
  else if (
    stats.totalProducts !== totals.totalProducts ||
    stats.publishedProducts !== totals.publishedProducts ||
    stats.outOfStockProducts !== totals.outOfStockProducts ||
    stats.activeOffers !== totals.activeOffers
  )
    reason = "GLOBAL_COUNTS";
  const storedRows = await db.query("categoryStats").take(CATEGORY_LIMIT + 1);
  const storedById = new Map<string, Doc<"categoryStats">>();
  if (!reason) {
    if (storedRows.length > CATEGORY_LIMIT) reason = "CATEGORY_STATS_LIMIT";
    else {
      for (const row of storedRows) {
        if (storedById.has(row.categoryId)) reason = "DUPLICATE_CATEGORY_STATS";
        storedById.set(row.categoryId, row);
      }
      for (const categoryId of categoryMap.keys())
        if (!categoryById.has(categoryId)) {
          reason = "PRODUCT_CATEGORY_MISSING";
          break;
        }
      if (!reason) {
        for (const category of categories) {
          const stored = storedById.get(category._id);
          const computed = categoryMap.get(category._id);
          const expected = computed ?? emptyCategoryCounts();
          if (!stored) {
            reason = "MISSING_CATEGORY_STATS";
            break;
          }
          if (
            stored.totalProducts !== expected.totalProducts ||
            stored.publishedProducts !== expected.publishedProducts ||
            stored.publishedOffers !== expected.publishedOffers
          ) {
            reason = "CATEGORY_COUNTS";
            break;
          }
        }
      }
      if (!reason) {
        for (const categoryId of storedById.keys())
          if (!categoryById.has(categoryId)) {
            reason = "ORPHAN_CATEGORY_STATS";
            break;
          }
      }
    }
  }
  await db.delete("catalogStatsTask", task._id);
  return reason
    ? { status: "mismatch" as const, reason, processed }
    : { status: "verified" as const, processed };
}
