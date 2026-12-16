import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import { visibleCategory } from "./catalog";
import { readMode } from "./readState";
import {
  categoryDTO,
  categoryForSlug,
  categoryDetails,
  categorySummary,
} from "./publicRead";
import { requireAdmin } from "./authz";
import { categoryFields } from "./fields";
import { publicCategoryImage } from "./categoryMedia";
import { protectedCatalogMutation } from "./catalogDomain";
import { deleteCategoryDomain, saveCategoryDomain } from "./catalog";
import {
  initialCategories,
  missingApprovedCategorySeeds,
} from "../shared/categories";
import { fail, integer } from "./validation";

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
          imageUrl: await publicCategoryImage(ctx.db, c),
        }
      : null;
  },
});

export const listAdmin = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id("categories"),
      name: v.string(),
      slug: v.string(),
      description: v.optional(v.string()),
      icon: categoryFields.icon,
      isActive: v.boolean(),
      sortOrder: v.number(),
      syncCursor: v.optional(v.union(v.string(), v.null())),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("categories").take(101);
    if (rows.length > 100) throw new ConvexError({ code: "CATEGORY_LIMIT" });
    return rows
      .filter((row) => row.slug !== "offers")
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder || a._creationTime - b._creationTime,
      )
      .map((row) => ({
        id: row._id,
        name: row.name,
        slug: row.slug,
        description: row.description,
        icon: row.icon,
        isActive: row.isActive,
        sortOrder: row.sortOrder,
        syncCursor: row.syncCursor,
      }));
  },
});

export const initializeApproved = protectedCatalogMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("categories").take(101);
    if (rows.length > 100) throw new ConvexError({ code: "CATEGORY_LIMIT" });
    let created = 0;
    const missing = missingApprovedCategorySeeds(rows.map((row) => row.slug));
    for (const seed of missing) {
      const sortOrder =
        initialCategories.findIndex((category) => category.slug === seed.slug) +
        1;
      await ctx.write.saveCategory({
        name: seed.name,
        slug: seed.slug,
        icon: seed.icon,
        isActive: true,
        sortOrder,
        updatedAt: Date.now(),
      });
      created++;
    }
    return { created };
  },
});

export const saveAdmin = protectedCatalogMutation({
  args: {
    id: v.id("categories"),
    data: v.object({
      name: categoryFields.name,
      description: categoryFields.description,
      icon: categoryFields.icon,
      isActive: categoryFields.isActive,
      sortOrder: categoryFields.sortOrder,
    }),
    imageAssetId: v.optional(v.union(v.id("mediaAssets"), v.null())),
  },
  handler: async (ctx, { id, data, imageAssetId }, _media, owner) => {
    const image = await ctx.write.categoryImage(owner, id, imageAssetId);
    return saveCategoryDomain(ctx, { id, data: { ...data, image } });
  },
});

export const deleteAdmin = protectedCatalogMutation({
  args: { id: v.id("categories") },
  handler: async (ctx, { id }, _media, owner) => {
    await ctx.write.categoryImage(owner, id, null);
    return deleteCategoryDomain(ctx, { id });
  },
});

export const reorderAdmin = protectedCatalogMutation({
  args: { ids: v.array(v.id("categories")) },
  handler: async (ctx, { ids }) => {
    if (ids.length > 100) fail("INVALID_ORDER", "ids");
    if (new Set(ids).size !== ids.length) fail("INVALID_ORDER", "ids");
    const rows = await ctx.db.query("categories").take(101);
    if (rows.length > 100) fail("INVALID_ORDER", "ids");
    const real = rows.filter((row) => row.slug !== "offers");
    if (real.length !== ids.length) fail("INVALID_ORDER", "ids");
    const byId = new Map(real.map((row) => [row._id, row]));
    if (ids.some((id) => !byId.has(id))) fail("INVALID_ORDER", "ids");
    for (const [index, id] of ids.entries()) {
      const row = byId.get(id);
      if (!row) fail("NOT_FOUND", "category");
      const sortOrder = integer(index + 1, "sortOrder");
      await ctx.write.saveCategory(
        {
          name: row.name,
          slug: row.slug,
          description: row.description,
          image: row.image,
          icon: row.icon,
          isActive: row.isActive,
          sortOrder,
          updatedAt: Date.now(),
          syncCursor: row.syncCursor,
        },
        id,
      );
    }
  },
});
