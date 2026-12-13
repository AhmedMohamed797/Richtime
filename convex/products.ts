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
import { requireAdmin } from "./authz";
import type { Doc } from "./_generated/dataModel";
import { saveProductDomain, visibleCategory } from "./catalog";
import { protectedCatalogMutation, type CatalogCtx } from "./catalogDomain";
import { productDraftFields } from "./fields";
import { galleryInput, productReferences } from "./media";
import { summaryFor } from "./summaryProjection";

function editableFields(p: Doc<"products">) {
  return {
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
  };
}

const draftArgs = {
  gallery: v.optional(galleryInput),
  slug: v.optional(v.string()),
  data: v.object(productDraftFields),
};

export const createAdmin = protectedCatalogMutation({
  args: draftArgs,
  handler: async (ctx, { data, slug, gallery }, media) => {
    const change = await media(null, gallery);
    const id = await saveProductDomain(
      ctx,
      null,
      { ...data, images: change.images, isActive: false },
      slug,
    );
    await change.commit(id);
    return id;
  },
});

const editArgs = {
  id: v.id("products"),
  expectedUpdatedAt: v.optional(v.number()),
};

const publicationArgs = {
  id: v.id("products"),
  expectedUpdatedAt: v.number(),
};

async function requirePublicationContext(
  ctx: CatalogCtx,
  product: Doc<"products">,
  categoryId = product.categoryId,
) {
  if (!visibleCategory(await ctx.db.get("categories", categoryId)))
    fail("CATEGORY_NOT_VISIBLE", "categoryId");
  // Only maintenance may reconstruct a missing historical summary.
  const summary = await summaryFor(ctx.db, product._id);
  if (!summary) fail("NOT_FOUND", "productSummary");
}

export const publishAdmin = protectedCatalogMutation({
  args: publicationArgs,
  handler: async (ctx, { id, expectedUpdatedAt }, media) => {
    const previous = await ctx.db.get("products", id);
    if (!previous) fail("NOT_FOUND", "product");
    const change = await media(previous, undefined, expectedUpdatedAt);
    await requirePublicationContext(ctx, previous);
    return saveProductDomain(ctx, previous, {
      ...editableFields(previous),
      images: change.images,
      isActive: true,
    });
  },
});

export const unpublishAdmin = protectedCatalogMutation({
  args: publicationArgs,
  handler: async (ctx, { id, expectedUpdatedAt }) => {
    const previous = await ctx.db.get("products", id);
    if (!previous) fail("NOT_FOUND", "product");
    if (previous.updatedAt !== expectedUpdatedAt)
      throw new ConvexError({ code: "STALE_PRODUCT" });
    // Withdrawing a product must work even when its media cannot be verified.
    await ctx.write.unpublishProduct(previous);
    return id;
  },
});

export const updateAdmin = protectedCatalogMutation({
  args: { ...editArgs, ...draftArgs },
  handler: async (
    ctx,
    { id, data, slug, gallery, expectedUpdatedAt },
    media,
  ) => {
    const previous = await ctx.db.get("products", id);
    if (!previous) fail("NOT_FOUND", "product");
    const change = await media(previous, gallery, expectedUpdatedAt);
    if (previous.isActive)
      await requirePublicationContext(ctx, previous, data.categoryId);
    await saveProductDomain(
      ctx,
      previous,
      { ...data, images: change.images, isActive: previous.isActive },
      slug,
    );
    await change.commit(id);
    return id;
  },
});

export const deleteAdmin = protectedCatalogMutation({
  args: editArgs,
  handler: async (ctx, { id, expectedUpdatedAt }, media) => {
    const previous = await ctx.db.get("products", id);
    if (!previous) fail("NOT_FOUND", "product");
    const change = await media(
      previous,
      previous.images.length ? [] : undefined,
      expectedUpdatedAt,
    );
    await ctx.write.deleteProduct(id);
    await change.commit(id);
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
      updatedAt: v.number(),
      gallery: v.union(galleryInput, v.null()),
      previews: v.array(
        v.object({
          assetId: v.id("mediaAssets"),
          src: v.string(),
          width: v.number(),
          height: v.number(),
        }),
      ),
      isActive: v.boolean(),
      isPublished: v.boolean(),
    }),
  ),
  handler: async (ctx, { id }) => {
    const admin = await requireAdmin(ctx);
    const p = await ctx.db.get("products", id);
    if (!p) return null;
    const refs = await productReferences(ctx.db, p);
    const gallery = p.images.flatMap(({ publicId, alt, isPrimary }) => {
      const asset = refs.find(
        (row) => row.publicId === publicId && row.ownerUserId === admin.userId,
      );
      return asset ? [{ assetId: asset._id, alt, isPrimary }] : [];
    });
    return {
      id,
      slug: p.slug,
      isActive: p.isActive,
      isPublished: p.isPublished,
      hasMedia: !!(p.images.length || refs.length),
      previews: refs.flatMap((row) =>
        row.ownerUserId === admin.userId &&
        row.status === "attached" &&
        row.secureUrl &&
        row.width &&
        row.height &&
        p.images.some(
          (image) =>
            image.publicId === row.publicId &&
            image.secureUrl === row.secureUrl,
        )
          ? [
              {
                assetId: row._id,
                src: row.secureUrl,
                width: row.width,
                height: row.height,
              },
            ]
          : [],
      ),
      updatedAt: p.updatedAt,
      gallery:
        gallery.length === p.images.length && refs.length === gallery.length
          ? gallery
          : null,
      data: editableFields(p),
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
