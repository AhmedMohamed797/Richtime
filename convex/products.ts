import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import {
  categoryDTO,
  categoryForSlug,
  coreDTO,
  emptyPage,
  options,
  productDetails,
  productReader,
  productSummary,
  validSlug,
} from "./publicRead";
import { normalizeName } from "./validation";

const paging = { paginationOpts: paginationOptsValidator };
const result = paginationResultValidator(productSummary);
export const listLatest = query({
  args: paging,
  returns: result,
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("products")
      .withIndex("by_published", (q) => q.eq("isPublished", true))
      .order("desc")
      .paginate(options(args.paginationOpts));
    return productReader(ctx).page(rows);
  },
});
export const listOffers = query({
  args: paging,
  returns: result,
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("products")
      .withIndex("by_offer_published", (q) =>
        q.eq("isOffer", true).eq("isPublished", true),
      )
      .order("desc")
      .paginate(options(args.paginationOpts));
    return productReader(ctx).page(rows);
  },
});
export const listByCategory = query({
  args: { slug: v.string(), ...paging },
  returns: result,
  handler: async (ctx, args) => {
    const opts = options(args.paginationOpts),
      c = await categoryForSlug(ctx, args.slug);
    if (!c) return emptyPage();
    const rows = await ctx.db
      .query("products")
      .withIndex("by_category_published", (q) =>
        q.eq("categoryId", c._id).eq("isPublished", true),
      )
      .order("desc")
      .paginate(opts);
    return productReader(ctx, c).page(rows);
  },
});
export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(productDetails, v.null()),
  handler: async (ctx, { slug }) => {
    if (!validSlug(slug)) return null;
    const p = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    const reader = productReader(ctx);
    if (!p || !(await reader.visible(p))) return null;
    const c = await reader.category(p.categoryId);
    return {
      ...coreDTO(p),
      category: categoryDTO(c!),
      description: p.description,
      stock: p.stock,
      colors: p.colors,
      images: [...p.images]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => ({ url: i.secureUrl, alt: i.alt, isPrimary: i.isPrimary })),
      amazonUrl: p.stock > 0 ? p.amazonUrl : undefined,
      jumiaUrl: p.stock > 0 ? p.jumiaUrl : undefined,
    };
  },
});
export const listRelated = query({
  args: { id: v.id("products") },
  returns: v.array(productSummary),
  handler: async (ctx, { id }) => {
    const p = await ctx.db.get("products", id),
      reader = productReader(ctx);
    if (!p || !(await reader.visible(p))) return [];
    const rows = await ctx.db
      .query("products")
      .withIndex("by_category_published", (q) =>
        q.eq("categoryId", p.categoryId).eq("isPublished", true),
      )
      .order("desc")
      .take(8);
    return (await reader.summaries(rows.filter((r) => r._id !== id))).slice(
      0,
      4,
    );
  },
});
export const getByIds = query({
  args: { ids: v.array(v.id("products")) },
  returns: v.array(productSummary),
  handler: async (ctx, { ids }) => {
    if (ids.length > 20) throw new ConvexError({ code: "FAVORITES_LIMIT" });
    const rows = await Promise.all(
      [...new Set(ids)].map((id) => ctx.db.get("products", id)),
    );
    return productReader(ctx).summaries(rows.filter((p) => p !== null));
  },
});
export const searchByName = query({
  args: { text: v.string(), categorySlug: v.optional(v.string()), ...paging },
  returns: result,
  handler: async (ctx, args) => {
    const opts = options(args.paginationOpts);
    if (args.text.length > 300 || Array.from(args.text).length > 150)
      throw new ConvexError({ code: "SEARCH_LENGTH" });
    const term = normalizeName(args.text);
    if (!term) return emptyPage();
    if (term.split(" ").length > 16)
      throw new ConvexError({ code: "SEARCH_TERMS" });
    const c =
      args.categorySlug === undefined
        ? null
        : await categoryForSlug(ctx, args.categorySlug);
    if (args.categorySlug !== undefined && !c) return emptyPage();
    const rows = await ctx.db
      .query("products")
      .withSearchIndex("search_name", (q) => {
        const match = q.search("normalizedName", term).eq("isPublished", true);
        return c ? match.eq("categoryId", c._id) : match;
      })
      .paginate(opts);
    return productReader(ctx, c ?? undefined).page(rows);
  },
});
