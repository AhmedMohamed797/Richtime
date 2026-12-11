// Installed only as convex/perfSync.js in the disposable performance backend.
import { getDocumentSize, v } from "convex/values";
import { api, internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import { categoryFields, productFields } from "./fields";

const categoryId = v.id("categories");
const productId = v.id("products");
const cursor = v.union(v.string(), v.null());
const jobs = "_scheduled_functions";
const newest = (ctx) => ctx.db.system.query(jobs).order("desc").first();
const inputs = (doc, fields) =>
  Object.fromEntries(
    Object.keys(fields)
      .filter((field) => doc[field] !== undefined)
      .map((field) => [field, doc[field]]),
  );

// The runMutation and cancel must share a transaction: runAfter(0) can win
// any race between two RPCs. Never cancel an unrelated or already-started job.
async function newWorker(ctx, previous, id, hold) {
  const job = await newest(ctx);
  if (
    !job ||
    job._id === previous ||
    job.name !== "catalog.js:syncCategory" ||
    job.args.length !== 1 ||
    job.args[0]?.id !== id ||
    job.state.kind !== "pending"
  )
    throw Error("Missing newly scheduled catalog.syncCategory for the target");
  if (hold) {
    await ctx.scheduler.cancel(job._id);
    if ((await ctx.db.system.get(jobs, job._id)).state.kind !== "canceled")
      throw Error("Continuation was not canceled in its creating transaction");
  }
  return job._id;
}

async function transition(ctx, id, isActive, hold) {
  const c = await ctx.db.get("categories", id);
  if (c.isActive === isActive) throw Error("Expected an activation change");
  const previous = (await newest(ctx))?._id ?? null;
  await ctx.runMutation(internal.catalog.saveCategory, {
    id,
    data: { ...inputs(c, categoryFields), isActive },
  });
  const changed = await ctx.db.get("categories", id);
  if (changed.isActive !== isActive || changed.syncCursor !== null)
    throw Error("Transition did not reset the durable cursor");
  return newWorker(ctx, previous, id, hold);
}

export const holdTransition = internalMutation({
  args: { id: categoryId, isActive: v.boolean() },
  handler: (ctx, { id, isActive }) => transition(ctx, id, isActive, true),
});

async function step(ctx, id, expectedCursor, hold) {
  const c = await ctx.db.get("categories", id);
  if (c.syncCursor !== expectedCursor) throw Error("Checkpoint changed");
  const previous = (await newest(ctx))?._id ?? null;
  await ctx.runMutation(internal.catalog.syncCategory, { id });
  const after = (await ctx.db.get("categories", id)).syncCursor;
  // All deliberate checkpoints occur early in a multi-batch category.
  if (typeof after !== "string" || !after || after === expectedCursor)
    throw Error("Expected the real worker to advance its cursor");
  return { cursor: after, job: await newWorker(ctx, previous, id, hold) };
}

export const advance = internalMutation({
  args: { id: categoryId, expectedCursor: cursor, hold: v.boolean() },
  handler: (ctx, { id, expectedCursor, hold }) =>
    step(ctx, id, expectedCursor, hold),
});

export const reverseWithPendingWorker = internalMutation({
  args: { id: categoryId, expectedCursor: v.string() },
  handler: async (ctx, { id, expectedCursor }) => {
    const active = (await ctx.db.get("categories", id)).isActive;
    const { job: stale } = await step(ctx, id, expectedCursor, false);
    const current = await transition(ctx, id, !active, false);
    if ((await ctx.db.system.get(jobs, stale)).state.kind !== "pending")
      throw Error("Old continuation must still be queued at reversal");
    return { stale, current };
  },
});

export const moveProduct = internalMutation({
  args: { id: productId, categoryId },
  handler: async (ctx, { id, categoryId }) => {
    const p = await ctx.db.get("products", id);
    return ctx.runMutation(internal.catalog.saveProduct, {
      id,
      data: { ...inputs(p, productFields), categoryId },
    });
  },
});

// Deliberately schema-shaped but domain-invalid legacy data. Production save
// paths must NOT be used to simulate corruption: they rightly reject it.
export const fault = internalMutation({
  args: { legacy: productId, stale: v.optional(productId) },
  handler: async (ctx, { legacy, stale }) => {
    await ctx.db.patch("products", legacy, { price: -1, isPublished: true });
    if (stale) await ctx.db.patch("products", stale, { isPublished: true });
  },
});

export const state = internalQuery({
  args: {
    id: categoryId,
    ids: v.optional(v.array(productId)),
    probeSlug: v.optional(v.string()),
    probeId: v.optional(productId),
  },
  handler: async (ctx, { id, ids = [], probeSlug, probeId }) => {
    if (ids.length > 16) throw Error("Too many checkpoint probes");
    const c = await ctx.db.get("categories", id);
    const flags = [];
    for (const pid of ids) {
      const p = await ctx.db.get("products", pid);
      flags.push({
        id: pid,
        published: p.isPublished,
        categoryId: p.categoryId,
      });
    }
    // During a natural run these two observations must share a read snapshot.
    const visible = probeSlug
      ? !!(await ctx.runQuery(api.products.getBySlug, { slug: probeSlug }))
      : null;
    return {
      active: c.isActive,
      settled: c.syncCursor === undefined,
      cursor: c.syncCursor ?? null,
      flags,
      visible,
      ...(probeId && {
        listed:
          (await ctx.runQuery(api.products.getByIds, { ids: [probeId] }))
            .length === 1,
      }),
    };
  },
});

export const flagsPage = internalQuery({
  args: { id: categoryId, cursor },
  handler: async (ctx, { id, cursor }) => {
    const page = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", id))
      .paginate({ cursor, numItems: 16, maximumBytesRead: 512 * 1024 });
    return {
      rows: page.page.map((p) => ({ id: p._id, published: p.isPublished })),
      documentBytes: page.page.reduce((sum, p) => sum + getDocumentSize(p), 0),
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});

export const headJob = internalQuery({
  args: {},
  handler: async (ctx) => (await newest(ctx))?._id ?? null,
});

export const jobsPage = internalQuery({
  args: { cursor },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.system
      .query(jobs)
      .order("desc")
      .paginate({ cursor, numItems: 64 });
    return {
      rows: page.page.map((j) => ({
        id: j._id,
        name: j.name,
        categoryId: j.args[0]?.id ?? null,
        state: j.state.kind,
        error: j.state.error ?? null,
        scheduled: j.scheduledTime,
        completed: j.completedTime ?? null,
      })),
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});
