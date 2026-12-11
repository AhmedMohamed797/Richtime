import { v } from "convex/values";
import { query } from "./_generated/server";
import { visibleCategory } from "./catalog";
import { readMode } from "./readState";
import {
  categoryDTO,
  categoryForSlug,
  categoryDetails,
  categorySummary,
} from "./publicRead";

export const listPublic = query({
  args: {},
  returns: v.array(categorySummary),
  handler: async (ctx) => {
    if ((await readMode(ctx.db)) === "closed") return [];
    const rows = await ctx.db
      .query("categories")
      .withIndex("by_active_sort", (q) => q.eq("isActive", true))
      .take(100);
    return rows.filter(visibleCategory).map(categoryDTO);
  },
});
export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(categoryDetails, v.null()),
  handler: async (ctx, { slug }) => {
    if ((await readMode(ctx.db)) === "closed") return null;
    const c = await categoryForSlug(ctx, slug);
    return c
      ? {
          ...categoryDTO(c),
          description: c.description,
          imageUrl: c.image?.secureUrl,
        }
      : null;
  },
});
