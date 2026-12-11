import { v, ConvexError } from "convex/values";
import type { PaginationOptions, PaginationResult } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { categoryFields } from "./fields";
import { publiclyVisible, visibleCategory } from "./catalog";
import { normalizeName } from "./validation";
import { readWindow } from "./readState";

const optionalString = v.optional(v.string());
export const categorySummary = v.object({
  id: v.id("categories"),
  name: v.string(),
  slug: v.string(),
  icon: categoryFields.icon,
  sortOrder: v.number(),
});
export const categoryDetails = v.object({
  ...categorySummary.fields,
  description: optionalString,
  imageUrl: optionalString,
});
const core = {
  id: v.id("products"),
  name: v.string(),
  slug: v.string(),
  price: v.number(),
  oldPrice: v.optional(v.number()),
  isOffer: v.boolean(),
  available: v.boolean(),
};
export const productSummary = v.object({
  ...core,
  thumbnailUrl: v.string(),
  imageAlt: optionalString,
});
export const productDetails = v.object({
  ...core,
  category: categorySummary,
  description: v.string(),
  stock: v.number(),
  colors: v.array(v.string()),
  images: v.array(
    v.object({ url: v.string(), alt: optionalString, isPrimary: v.boolean() }),
  ),
  amazonUrl: optionalString,
  jumiaUrl: optionalString,
});
export const publicSettings = v.object({
  bannerTitle: optionalString,
  bannerImageUrl: optionalString,
  bannerAlt: optionalString,
  phone: optionalString,
  whatsappNumber: optionalString,
  email: optionalString,
  socialLinks: v.optional(
    v.array(v.object({ label: v.string(), url: v.string() })),
  ),
});
export function categoryDTO(c: Doc<"categories">) {
  return {
    id: c._id,
    name: c.name,
    slug: c.slug,
    icon: c.icon,
    sortOrder: c.sortOrder,
  };
}
export function validSlug(s: string) {
  return (
    Array.from(s).length <= 120 &&
    /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(s) &&
    normalizeName(s) === s
  );
}
export async function categoryForSlug(ctx: QueryCtx, slug: string) {
  if (!validSlug(slug)) return null;
  const c = await ctx.db
    .query("categories")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  return visibleCategory(c) ? c : null;
}
export function coreDTO(p: Doc<"products">) {
  return {
    id: p._id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    oldPrice: p.oldPrice,
    isOffer: p.isOffer,
    available: p.stock > 0,
  };
}
export function productReader(ctx: QueryCtx, known?: Doc<"categories">) {
  const cache = new Map<Id<"categories">, Doc<"categories"> | null>();
  if (known) cache.set(known._id, known);
  async function category(id: Id<"categories">) {
    if (!cache.has(id)) cache.set(id, await ctx.db.get("categories", id));
    return cache.get(id) ?? null;
  }
  return {
    category,
    visible: (p: Doc<"products">) => publiclyVisible(ctx, p, category),
  };
}
export function options(input: PaginationOptions) {
  if (
    !Number.isInteger(input.numItems) ||
    input.numItems < 1 ||
    input.numItems > 40
  )
    throw new ConvexError({ code: "PAGE_SIZE" });
  return { ...input, maximumRowsRead: 64, maximumBytesRead: 1024 * 1024 };
}
export function emptyPage() {
  return { page: [], isDone: true, continueCursor: "" };
}

// Cursors are opaque to clients. Both halves of a reactive split must stay
// in the same serving generation, even across a rebuild of the same index.
export async function pageWindow(ctx: QueryCtx, opts: PaginationOptions) {
  const state = await readWindow(ctx.db);
  if (!state) return null;
  const prefix = `${state.generation}:`;
  const unwrap = (cursor: string) => {
    if (!cursor.startsWith(prefix) || cursor.length === prefix.length)
      throw new ConvexError({
        code: "INVALID_CURSOR",
        message: "Restart pagination with a null cursor",
      });
    return cursor.slice(prefix.length);
  };
  return {
    mode: state.mode,
    options: () => ({
      ...opts,
      cursor: opts.cursor === null ? null : unwrap(opts.cursor),
      ...(opts.endCursor != null && { endCursor: unwrap(opts.endCursor) }),
    }),
    wrap<T>(result: PaginationResult<T>) {
      return {
        ...result,
        continueCursor: result.continueCursor && prefix + result.continueCursor,
        ...(result.splitCursor && { splitCursor: prefix + result.splitCursor }),
      };
    },
  };
}
