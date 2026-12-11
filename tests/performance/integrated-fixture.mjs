// Installed only on the disposable integrated backend. No application module is rewritten.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import { grantFor, summaryFor, synchronize } from "./summaryProjection";

const product = v.id("products");
export const records = internalQuery({
  args: { ids: v.array(product) },
  handler: (ctx, { ids }) => {
    if (ids.length > 32) throw Error("Invalid derived sample size");
    return Promise.all(
      ids.map(async (id) => ({
        summary: await summaryFor(ctx.db, id),
        grant: await grantFor(ctx.db, id),
      })),
    );
  },
});

export const emptyDerived = internalQuery({
  args: {},
  handler: async (ctx) =>
    !(await ctx.db.query("productSummaries").first()) &&
    !(await ctx.db.query("publicationGrants").first()),
});

// This represents an invalid legacy write INSIDE the managed boundary. The
// raw perfSync:fault and adversary replays do not call this or synchronize.
export const managedLegacy = internalMutation({
  args: { legacy: product, stale: v.optional(product) },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.perfSync.fault, args);
    await synchronize(ctx.db, args.legacy);
    if (args.stale) await synchronize(ctx.db, args.stale);
  },
});
