import type { PaginationResult } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type DatabaseReader,
  type DatabaseWriter,
  type MutationCtx,
} from "./_generated/server";
import {
  catalogState,
  type Checkpoint,
  maintenanceOperation,
  modeFor,
  type ReadMode,
} from "./readState";
import { matchesSource, synchronize } from "./summaryProjection";
import { validForPublication } from "./validation";
import {
  rebuildStatsBegin as rebuildStatsBeginDomain,
  rebuildStatsStep as rebuildStatsStepDomain,
  verifyStatsBegin as verifyStatsBeginDomain,
  verifyStatsStep as verifyStatsStepDomain,
} from "./catalogStats";

type State = { stage: ReadMode } | Checkpoint;
const pageSize = 32;
const pageLimits = {
  numItems: pageSize,
  maximumRowsRead: pageSize,
  maximumBytesRead: 512 * 1024,
};

function describe(state: State | "duplicate" | null) {
  const stage =
    state === null ? "missing" : state === "duplicate" ? state : state.stage;
  const work =
    state && state !== "duplicate" && "operation" in state ? state : null;
  return {
    mode: modeFor(stage),
    stage,
    operation: work?.operation,
    cursor: work?.cursor,
    offset: work?.offset,
    counts: work?.counts,
    firstIssue: work?.firstIssue,
    firstWarning: work?.firstWarning,
  };
}

async function singleton(db: DatabaseReader) {
  const state = await catalogState(db);
  if (state === "duplicate")
    throw new ConvexError({ code: "DUPLICATE_CATALOG_STATE" });
  return state;
}

async function setState(
  db: DatabaseWriter,
  current: Doc<"catalogReadState"> | null,
  next: State,
) {
  if (current && modeFor(next.stage) === "closed") {
    await db.replace("catalogReadState", current._id, next);
  } else {
    // A new serving window gets a new cursor generation, even on a rebuild
    // back to the same model. Readers see the old or new singleton, never both.
    if (current) await db.delete("catalogReadState", current._id);
    await db.insert("catalogReadState", next);
  }
  return describe(next);
}

export const status = internalQuery({
  args: {},
  handler: async ({ db }) => describe(await catalogState(db)),
});

// Explicitly invalidate any previous checkpoint BEFORE privileged writes. A
// complete database restore can replace this table: isolate callers externally.
export const close = internalMutation({
  args: {},
  handler: async ({ db }) => {
    const previous = await singleton(db);
    if (previous?.stage === "closed") return describe(previous);
    return setState(db, previous, { stage: "closed" });
  },
});

export const begin = internalMutation({
  args: { operation: maintenanceOperation },
  handler: async ({ db }, { operation }) => {
    const previous = await singleton(db);
    if (previous && "operation" in previous) {
      if (previous.operation === operation) return describe(previous);
      if (previous.stage !== "failed")
        throw new ConvexError({ code: "CATALOG_MAINTENANCE_BUSY" });
    }
    return setState(db, previous, {
      stage: operation === "rebuild" ? "drop-grants" : "verify-products",
      operation,
      counts: {
        rebuilt: 0,
        products: 0,
        summaries: 0,
        grants: 0,
        issues: 0,
        invalidPublished: 0,
        missingCategory: 0,
        hiddenCategory: 0,
      },
    });
  },
});

function passed({ counts, firstIssue, operation }: Checkpoint) {
  return (
    !firstIssue &&
    counts.issues === 0 &&
    counts.products === counts.summaries &&
    counts.grants <= counts.products &&
    (operation !== "rebuild" || counts.rebuilt === counts.products)
  );
}

function issue(work: Checkpoint, code: string, productId: Id<"products">) {
  work.counts.issues++;
  work.firstIssue ??= { code, productId };
}

function warn(
  work: Checkpoint,
  code: "invalidPublished" | "missingCategory" | "hiddenCategory",
  productId: Id<"products">,
) {
  work.counts[code]++;
  work.firstWarning ??= { code, productId };
}

async function auditProduct(
  db: DatabaseReader,
  work: Checkpoint,
  p: Doc<"products">,
) {
  const [summaries, grants, category] = await Promise.all([
    db
      .query("productSummaries")
      .withIndex("by_product", (q) => q.eq("productId", p._id))
      .take(2),
    db
      .query("publicationGrants")
      .withIndex("by_product", (q) => q.eq("productId", p._id))
      .take(2),
    db.get("categories", p.categoryId),
  ]);
  work.counts.products++;
  if (p.isPublished && !validForPublication(p))
    warn(work, "invalidPublished", p._id);
  if (!category) warn(work, "missingCategory", p._id);
  else if (
    p.isPublished &&
    (category.slug === "offers" ||
      (!category.isActive && category.syncCursor === undefined))
  ) {
    warn(work, "hiddenCategory", p._id);
  }
  if (!summaries.length) issue(work, "MISSING_SUMMARY", p._id);
  if (summaries.length > 1) issue(work, "DUPLICATE_SUMMARY", p._id);
  if (grants.length > 1) issue(work, "DUPLICATE_GRANT", p._id);
  if (
    summaries.length === 1 &&
    grants.length <= 1 &&
    !(await matchesSource(p, summaries[0], grants[0] ?? null))
  ) {
    issue(work, "PROJECTION_OR_GRANT", p._id);
  }
}

// Only the immutable input table of the current pass uses a continuation
// cursor. If joins to unusually large restored rows exhaust headroom, resume
// within this same bounded page instead of skipping its unprocessed tail.
async function visitPage<T>(
  ctx: MutationCtx,
  work: Checkpoint,
  page: PaginationResult<T>,
  next: Checkpoint["stage"],
  visit: (row: T) => Promise<void>,
) {
  const start = work.offset ?? 0;
  for (let i = start; i < page.page.length; i++) {
    await visit(page.page[i]);
    if (i + 1 < page.page.length && (i + 1 - start) % 2 === 0) {
      const { bytesRead, bytesWritten } =
        await ctx.meta.getTransactionMetrics();
      // Two forward joins can fetch up to ten 1 MiB documents (two of each
      // derived type and a category per source); reserve checkpoint space too.
      if (
        bytesRead.remaining < 11 * 1024 * 1024 ||
        bytesWritten.remaining < 5 * 1024 * 1024
      ) {
        work.offset = i + 1;
        return;
      }
    }
  }
  work.offset = undefined;
  work.cursor = page.isDone ? undefined : page.continueCursor;
  if (page.isDone) {
    work.stage = next === "ready" && !passed(work) ? "failed" : next;
    work.lastSourceTime = undefined;
    work.lastSummaryTime = undefined;
  }
}

export const step = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { db } = ctx;
    const work = await singleton(db);
    if (
      !work ||
      !("operation" in work) ||
      work.stage === "ready" ||
      work.stage === "failed"
    )
      return describe(work);
    const opts = { ...pageLimits, cursor: work.cursor ?? null };
    if (work.stage === "drop-grants" || work.stage === "drop-summaries") {
      // Deletion is its own durable checkpoint. Read from the head each
      // time; no cursor into a table we are erasing is reused.
      const grants = work.stage === "drop-grants";
      const table = grants ? "publicationGrants" : "productSummaries";
      const page = await db
        .query(table)
        .withIndex("by_creation_time")
        .paginate({ ...pageLimits, cursor: null });
      for (const row of page.page) await db.delete(table, row._id);
      if (page.isDone) work.stage = grants ? "drop-summaries" : "backfill";
    } else if (work.stage === "backfill" || work.stage === "verify-products") {
      const rebuild = work.stage === "backfill";
      const page = await db
        .query("products")
        .withIndex("by_creation_time")
        .order("asc")
        .paginate(opts);
      await visitPage(
        ctx,
        work,
        page,
        rebuild ? "verify-products" : "verify-summaries",
        async (p) => {
          // Await each insert in source order, including within a single page.
          // Search breaks equal-relevance ties by physical summary creation time.
          if (rebuild) {
            await synchronize(db, p._id);
            work.counts.rebuilt++;
          } else await auditProduct(db, work, p);
        },
      );
    } else {
      const summaries = work.stage === "verify-summaries";
      const table = summaries ? "productSummaries" : "publicationGrants";
      const page = await db
        .query(table)
        .withIndex("by_creation_time")
        .order("asc")
        .paginate(opts);
      await visitPage(
        ctx,
        work,
        page,
        summaries ? "verify-grants" : "ready",
        async (row) => {
          work.counts[summaries ? "summaries" : "grants"]++;
          if (!(await db.get("products", row.productId)))
            issue(
              work,
              summaries ? "ORPHAN_SUMMARY" : "ORPHAN_GRANT",
              row.productId,
            );
          if ("productCreationTime" in row) {
            // Forward coverage certified productCreationTime. Strict monotonicity
            // in the physical summary index proves every search tie is ordered;
            // ambiguous equal timestamps in a privileged restore fail closed.
            if (
              work.lastSourceTime !== undefined &&
              !(
                row.productCreationTime > work.lastSourceTime &&
                row._creationTime > work.lastSummaryTime!
              )
            ) {
              issue(work, "CREATION_ORDER", row.productId);
            }
            work.lastSourceTime = row.productCreationTime;
            work.lastSummaryTime = row._creationTime;
          }
        },
      );
    }
    // Commit the checkpoint WITH this page's changes (or none on exception).
    await db.patch("catalogReadState", work._id, {
      stage: work.stage,
      counts: work.counts,
      cursor: work.cursor,
      offset: work.offset,
      lastSourceTime: work.lastSourceTime,
      lastSummaryTime: work.lastSummaryTime,
      firstIssue: work.firstIssue,
      firstWarning: work.firstWarning,
    });
    return describe(work);
  },
});

export const activate = internalMutation({
  args: {},
  handler: async ({ db }) => {
    const state = await singleton(db);
    if (state?.stage === "compact") return describe(state);
    if (state?.stage !== "ready" || !passed(state))
      throw new ConvexError({ code: "CATALOG_NOT_VERIFIED" });
    return setState(db, state, { stage: "compact" });
  },
});

export const rollback = internalMutation({
  args: {},
  handler: async ({ db }) => {
    const state = await singleton(db);
    if (state?.stage === "source") return describe(state);
    // Never consume a previous compact approval on rollback. Re-entering
    // compact requires a fresh audit, even when the old derived rows remain.
    return setState(db, state, { stage: "source" });
  },
});

// Operator-run transactional counter maintenance. Both procedures are bounded
// per call and resumable across calls; no cron or automatic migration invokes
// them. Results are returned to the operator and the task row is cleared when
// a pass completes.
export const rebuildStatsBegin = internalMutation({
  args: {},
  handler: async ({ db }) => rebuildStatsBeginDomain(db),
});
export const rebuildStatsStep = internalMutation({
  args: { limit: v.optional(v.number()) },
  handler: async ({ db }, { limit }) => rebuildStatsStepDomain(db, limit),
});
export const verifyStatsBegin = internalMutation({
  args: {},
  handler: async ({ db }) => verifyStatsBeginDomain(db),
});
export const verifyStatsStep = internalMutation({
  args: { limit: v.optional(v.number()) },
  handler: async ({ db }, { limit }) => verifyStatsStepDomain(db, limit),
});
