import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import { cardReader } from "./cardReader";
import { readMode } from "./readState";
import {
  categoryDTO,
  categoryForSlug,
  coreDTO,
  emptyPage,
  options,
  pageWindow,
  productDetails,
  productReader,
  productSummary,
  validSlug,
} from "./publicRead";
import { fail, normalizeName } from "./validation";
import type { Doc, Id } from "./_generated/dataModel";
import { requireAdmin } from "./authz";
import { saveProductDomain } from "./catalog";
import { protectedCatalogMutation, type CatalogCtx } from "./catalogDomain";
import { productDraftFields } from "./fields";

async function hasMedia(db: CatalogCtx["db"], product: Doc<"products">) {
  if (product.images.length) return true;
  // A reservation can exist before an image appears in the gallery.
  const reservation = await db
    .query("mediaAssets")
    .withIndex("by_reference", (q) =>
      q.eq("referenceType", "product").eq("referenceId", product._id),
    )
    .first();
  return reservation !== null;
}

async function editableDraft(ctx: CatalogCtx, id: Id<"products">) {
  const product = await ctx.db.get("products", id);
  if (!product) fail("NOT_FOUND", "product");
  if (await hasMedia(ctx.db, product)) fail("PRODUCT_HAS_MEDIA", "images");
  if (product.isActive || product.isPublished)
    fail("PRODUCT_NOT_DRAFT", "product");
  return product;
}

const draftArgs = {
  slug: v.optional(v.string()),
  data: v.object(productDraftFields),
};

export const createAdmin = protectedCatalogMutation({
  args: draftArgs,
  handler: (ctx, { data, slug }) =>
    saveProductDomain(ctx, null, { ...data, images: [], isActive: false }, slug),
});

export const updateAdmin = protectedCatalogMutation({
  args: { id: v.id("products"), ...draftArgs },
  handler: async (ctx, { id, data, slug }) => {
    const previous = await editableDraft(ctx, id);
    return saveProductDomain(
      ctx,
      previous,
      { ...data, images: [], isActive: false },
      slug,
    );
  },
});

export const deleteAdmin = protectedCatalogMutation({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    await editableDraft(ctx, id);
    await ctx.write.deleteProduct(id);
  },
});

export const getAdmin = query({
  args: { id: v.id("products") },
  returns: v.union(
    v.null(),
    v.object({
      id: v.id("products"),
      slug: v.string(),
      data: draftArgs.data,
      hasMedia: v.boolean(),
      isActive: v.boolean(),
      isPublished: v.boolean(),
    }),
  ),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const p = await ctx.db.get("products", id);
    if (!p) return null;
    return {
      id,
      slug: p.slug,
      isActive: p.isActive,
      isPublished: p.isPublished,
      hasMedia: await hasMedia(ctx.db, p),
      data: {
        categoryId: p.categoryId,
        name: p.name,
        description: p.description,
        price: p.price,
        oldPrice: p.oldPrice,
        stock: p.stock,
        colors: p.colors,
        amazonUrl: p.amazonUrl,
        jumiaUrl: p.jumiaUrl,
        isOffer: p.isOffer,
      },
    };
  },
});

const paging = { paginationOpts: paginationOptsValidator };
const result = paginationResultValidator(productSummary);
export const listLatest = query({
  args: paging,
  returns: result,
  handler: async (ctx, args) => {
    const window = await pageWindow(ctx, options(args.paginationOpts));
    if (!window) return emptyPage();
    const reader = cardReader(ctx, window.mode);
    const rows = await reader
      .query()
      .withIndex("by_published", (q) => q.eq("isPublished", true))
      .order("desc")
      .paginate(window.options());
    return reader.page(window.wrap(rows));
  },
});
export const listOffers = query({
  args: paging,
  returns: result,
  handler: async (ctx, args) => {
    const window = await pageWindow(ctx, options(args.paginationOpts));
    if (!window) return emptyPage();
    const reader = cardReader(ctx, window.mode);
    const rows = await reader
      .query()
      .withIndex("by_offer_published", (q) =>
        q.eq("isOffer", true).eq("isPublished", true),
      )
      .order("desc")
      .paginate(window.options());
    return reader.page(window.wrap(rows));
  },
});
export const listByCategory = query({
  args: { slug: v.string(), ...paging },
  returns: result,
  handler: async (ctx, args) => {
    const window = await pageWindow(ctx, options(args.paginationOpts));
    if (!window) return emptyPage();
    const c = await categoryForSlug(ctx, args.slug);
    if (!c) return emptyPage();
    const reader = cardReader(ctx, window.mode, c);
    const rows = await reader
      .query()
      .withIndex("by_category_published", (q) =>
        q.eq("categoryId", c._id).eq("isPublished", true),
      )
      .order("desc")
      .paginate(window.options());
    return reader.page(window.wrap(rows));
  },
});
export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(productDetails, v.null()),
  handler: async (ctx, { slug }) => {
    if (!validSlug(slug) || (await readMode(ctx.db)) === "closed") return null;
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
    const mode = await readMode(ctx.db);
    if (mode === "closed") return [];
    const reader = cardReader(ctx, mode);
    const p = await reader.byId(id);
    if (!p) return [];
    const rows = await reader
      .query()
      .withIndex("by_category_published", (q) =>
        q.eq("categoryId", p.categoryId).eq("isPublished", true),
      )
      .order("desc")
      .take(8);
    const peers = rows.filter(
      (r) => ("productId" in r ? r.productId : r._id) !== id,
    );
    return (await reader.summaries(peers)).slice(0, 4);
  },
});
export const getByIds = query({
  args: { ids: v.array(v.id("products")) },
  returns: v.array(productSummary),
  handler: async (ctx, { ids }) => {
    if (ids.length > 20) throw new ConvexError({ code: "FAVORITES_LIMIT" });
    const mode = await readMode(ctx.db);
    return mode === "closed"
      ? []
      : cardReader(ctx, mode).favorites(new Set(ids));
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
    const window = await pageWindow(ctx, opts);
    if (!window) return emptyPage();
    const c =
      args.categorySlug === undefined
        ? null
        : await categoryForSlug(ctx, args.categorySlug);
    if (args.categorySlug !== undefined && !c) return emptyPage();
    const reader = cardReader(ctx, window.mode, c ?? undefined);
    const rows = await reader
      .query()
      .withSearchIndex("search_name", (q) => {
        const match = q.search("normalizedName", term).eq("isPublished", true);
        return c ? match.eq("categoryId", c._id) : match;
      })
      .paginate(window.options());
    return reader.page(window.wrap(rows));
  },
});
