import { defineTable } from "convex/server";
import { ConvexError, type Infer, v } from "convex/values";
import type { DatabaseReader } from "./_generated/server";

const mode = v.union(
  v.literal("closed"),
  v.literal("source"),
  v.literal("compact"),
);
export const maintenanceOperation = v.union(
  v.literal("rebuild"),
  v.literal("verify"),
);
const finding = v.object({ code: v.string(), productId: v.id("products") });
const checkpoint = v.object({
  stage: v.union(
    v.literal("drop-grants"),
    v.literal("drop-summaries"),
    v.literal("backfill"),
    v.literal("verify-products"),
    v.literal("verify-summaries"),
    v.literal("verify-grants"),
    v.literal("ready"),
    v.literal("failed"),
  ),
  operation: maintenanceOperation,
  cursor: v.optional(v.string()),
  offset: v.optional(v.number()),
  lastSourceTime: v.optional(v.number()),
  lastSummaryTime: v.optional(v.number()),
  counts: v.object({
    rebuilt: v.number(),
    products: v.number(),
    summaries: v.number(),
    grants: v.number(),
    issues: v.number(),
    invalidPublished: v.number(),
    missingCategory: v.number(),
    hiddenCategory: v.number(),
  }),
  firstIssue: v.optional(finding),
  firstWarning: v.optional(finding),
});

export type Checkpoint = Infer<typeof checkpoint>;
export type ReadMode = Infer<typeof mode>;
export const readStateTable = defineTable(
  v.union(v.object({ stage: mode }), checkpoint),
);

export async function catalogState(db: DatabaseReader) {
  const rows = await db
    .query("catalogReadState")
    .withIndex("by_creation_time")
    .take(2);
  if (rows.length > 1) return "duplicate" as const;
  return rows.length === 1 ? rows[0] : null;
}

export function modeFor(stage?: string): ReadMode {
  return stage === "source" || stage === "compact" ? stage : "closed";
}

export async function readWindow(
  db: DatabaseReader,
): Promise<{ mode: "source" | "compact"; generation: string } | null> {
  const state = await catalogState(db);
  if (!state || state === "duplicate") return null;
  const mode = modeFor(state.stage);
  return mode === "closed" ? null : { mode, generation: state._id };
}

export async function readMode(db: DatabaseReader): Promise<ReadMode> {
  return (await readWindow(db))?.mode ?? "closed";
}

// Called in the writer's transaction, including workers. Missing state permits
// ordinary synchronized writes on a fresh database, but never public reads.
export async function assertCatalogWritable(db: DatabaseReader): Promise<void> {
  const state = await catalogState(db);
  if (state === "duplicate" || (state && modeFor(state.stage) === "closed")) {
    throw new ConvexError({ code: "CATALOG_MAINTENANCE" });
  }
}
