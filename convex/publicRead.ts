import { v, ConvexError, type Infer } from "convex/values";
import type { PaginationOptions, PaginationResult } from "convex/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { categoryFields } from "./fields";
import { publiclyVisible, visibleCategory } from "./catalog";
import { normalizeName } from "./validation";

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
  const visible = (p: Doc<"products">) => publiclyVisible(ctx, p, category);
  async function summaries(rows: Doc<"products">[]) {
    const result: Infer<typeof productSummary>[] = [];
    for (const p of rows) {
      if (await visible(p)) {
        const img = p.images.find((i) => i.isPrimary)!;
        result.push({
          ...coreDTO(p),
          thumbnailUrl: img.thumbnailUrl ?? img.secureUrl,
          imageAlt: img.alt,
        });
      }
    }
    return result;
  }
  return {
    visible,
    category,
    summaries,
    async page(result: PaginationResult<Doc<"products">>) {
      return { ...result, page: await summaries(result.page) };
    },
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
