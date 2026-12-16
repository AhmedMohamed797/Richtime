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
import { CATEGORY_LIMIT, getCatalogStats } from "./catalogStats";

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

// Partial commerce edits keep the rest of the draft untouched. Passing null
// clears an optional field; omitting it preserves the current value.
const commerceArgs = {
  id: v.id("products"),
  expectedUpdatedAt: v.number(),
  price: v.optional(v.number()),
  oldPrice: v.optional(v.union(v.number(), v.null())),
  stock: v.optional(v.number()),
  isOffer: v.optional(v.boolean()),
  amazonUrl: v.optional(v.union(v.string(), v.null())),
  jumiaUrl: v.optional(v.union(v.string(), v.null())),
};

export const updateCommerceAdmin = protectedCatalogMutation({
  args: commerceArgs,
  handler: async (ctx, args, media) => {
    const previous = await ctx.db.get("products", args.id);
    if (!previous) fail("NOT_FOUND", "product");
    const change = await media(previous, undefined, args.expectedUpdatedAt);
    const current = editableFields(previous);
    const draft = {
      ...current,
      price: args.price ?? current.price,
      oldPrice:
        args.oldPrice === null
          ? undefined
          : (args.oldPrice ?? current.oldPrice),
      stock: args.stock ?? current.stock,
      isOffer: args.isOffer ?? current.isOffer,
      amazonUrl:
        args.amazonUrl === null
          ? undefined
          : (args.amazonUrl ?? current.amazonUrl),
      jumiaUrl:
        args.jumiaUrl === null
          ? undefined
          : (args.jumiaUrl ?? current.jumiaUrl),
    };
    if (previous.isActive) await requirePublicationContext(ctx, previous);
    await saveProductDomain(ctx, previous, {
      ...draft,
      images: change.images,
      isActive: previous.isActive,
    });
    await change.commit(args.id);
    const saved = await ctx.db.get("products", args.id);
    return {
      id: args.id,
      updatedAt: saved?.updatedAt ?? previous.updatedAt,
      price: saved?.price ?? draft.price,
      oldPrice: saved?.oldPrice,
      stock: saved?.stock ?? draft.stock,
      available: (saved?.stock ?? draft.stock) > 0,
      isOffer: saved?.isOffer ?? draft.isOffer,
    };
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

export const dashboardMetrics = query({
  args: {},
  returns: v.union(
    v.object({
      status: v.literal("ready"),
      metrics: v.object({
        totalProducts: v.number(),
        publishedProducts: v.number(),
        outOfStockProducts: v.number(),
        activeOffers: v.number(),
      }),
      categories: v.array(
        v.object({
          id: v.id("categories"),
          name: v.string(),
          slug: v.string(),
          isActive: v.boolean(),
          visible: v.boolean(),
          syncPending: v.boolean(),
          totalProducts: v.number(),
          publishedProducts: v.number(),
        }),
      ),
    }),
    v.object({ status: v.literal("stale") }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const stats = await getCatalogStats(ctx.db);
    let freshEmptyDatabase = false;
    let metrics = {
      totalProducts: 0,
      publishedProducts: 0,
      outOfStockProducts: 0,
      activeOffers: 0,
    };
    if (!stats) {
      const anyProduct = await ctx.db.query("products").first();
      if (anyProduct) return { status: "stale" as const };
      freshEmptyDatabase = true;
    } else {
      if (stats.status !== "ready") return { status: "stale" as const };
      metrics = {
        totalProducts: stats.totalProducts,
        publishedProducts: stats.publishedProducts,
        outOfStockProducts: stats.outOfStockProducts,
        activeOffers: stats.activeOffers,
      };
    }
    const categories = await ctx.db
      .query("categories")
      .take(CATEGORY_LIMIT + 1);
    if (categories.length > CATEGORY_LIMIT)
      throw new ConvexError({ code: "CATEGORY_LIMIT" });
    const categoryStats = freshEmptyDatabase
      ? []
      : await ctx.db.query("categoryStats").take(CATEGORY_LIMIT + 1);
    if (categoryStats.length > CATEGORY_LIMIT)
      return { status: "stale" as const };
    const countersByCategory = new Map(
      categoryStats.map((row) => [row.categoryId, row]),
    );
    const summaries = [];
    for (const category of categories
      .filter((row) => row.slug !== "offers")
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder ||
          left._creationTime - right._creationTime,
      )) {
      const counters = countersByCategory.get(category._id);
      if (!counters && !freshEmptyDatabase) return { status: "stale" as const };
      summaries.push({
        id: category._id,
        name: category.name,
        slug: category.slug,
        isActive: category.isActive,
        visible: visibleCategory(category),
        syncPending: category.syncCursor !== undefined,
        totalProducts: counters?.totalProducts ?? 0,
        publishedProducts: counters?.publishedProducts ?? 0,
      });
    }
    return {
      status: "ready" as const,
      metrics,
      categories: summaries,
    };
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

const adminListingItem = v.object({
  id: v.id("products"),
  name: v.string(),
  slug: v.string(),
  price: v.number(),
  oldPrice: v.optional(v.number()),
  stock: v.number(),
  isPublished: v.boolean(),
  isActive: v.boolean(),
  status: v.union(v.literal("published"), v.literal("draft")),
  isOffer: v.boolean(),
  available: v.boolean(),
  category: v.object({
    id: v.id("categories"),
    name: v.string(),
    slug: v.string(),
  }),
  primaryImage: v.optional(
    v.object({
      url: v.string(),
      alt: v.optional(v.string()),
      width: v.number(),
      height: v.number(),
    }),
  ),
});

export const listAdmin = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    categoryId: v.optional(v.id("categories")),
    publication: v.optional(
      v.union(
        v.literal("all"),
        v.literal("published"),
        v.literal("unpublished"),
      ),
    ),
    stock: v.optional(
      v.union(
        v.literal("all"),
        v.literal("in_stock"),
        v.literal("out_of_stock"),
      ),
    ),
    offers: v.optional(
      v.union(v.literal("all"), v.literal("offers"), v.literal("not_offers")),
    ),
    sort: v.optional(v.union(v.literal("newest"), v.literal("oldest"))),
  },
  returns: paginationResultValidator(adminListingItem),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const publication = args.publication ?? "all";
    const stock = args.stock ?? "all";
    const offers = args.offers ?? "all";
    const sort = args.sort ?? "newest";
    const term = args.search?.trim();
    const categoryId = args.categoryId;
    let page;
    if (term) {
      const normalized = normalizeName(term);
      if (!normalized) {
        page = await ctx.db
          .query("products")
          .withIndex("by_creation_time")
          .order(sort === "oldest" ? "asc" : "desc")
          .paginate(args.paginationOpts);
      } else if (categoryId) {
        page = await ctx.db
          .query("products")
          .withSearchIndex("search_name", (q) => {
            const match = q.search("normalizedName", normalized);
            if (publication === "published")
              return match.eq("isPublished", true).eq("categoryId", categoryId);
            if (publication === "unpublished")
              return match
                .eq("isPublished", false)
                .eq("categoryId", categoryId);
            return match.eq("categoryId", categoryId);
          })
          .paginate(args.paginationOpts);
      } else if (publication === "published") {
        page = await ctx.db
          .query("products")
          .withSearchIndex("search_name", (q) =>
            q.search("normalizedName", normalized).eq("isPublished", true),
          )
          .paginate(args.paginationOpts);
      } else if (publication === "unpublished") {
        page = await ctx.db
          .query("products")
          .withSearchIndex("search_name", (q) =>
            q.search("normalizedName", normalized).eq("isPublished", false),
          )
          .paginate(args.paginationOpts);
      } else {
        page = await ctx.db
          .query("products")
          .withSearchIndex("search_name", (q) =>
            q.search("normalizedName", normalized),
          )
          .paginate(args.paginationOpts);
      }
    } else if (categoryId && publication !== "all") {
      page = await ctx.db
        .query("products")
        .withIndex("by_category_published", (q) =>
          q
            .eq("categoryId", categoryId)
            .eq("isPublished", publication === "published"),
        )
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else if (categoryId) {
      page = await ctx.db
        .query("products")
        .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else if (offers === "offers" && publication !== "all") {
      page = await ctx.db
        .query("products")
        .withIndex("by_offer_published", (q) =>
          q.eq("isOffer", true).eq("isPublished", publication === "published"),
        )
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else if (offers === "offers") {
      page = await ctx.db
        .query("products")
        .withIndex("by_creation_time")
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else if (publication === "published") {
      page = await ctx.db
        .query("products")
        .withIndex("by_published", (q) => q.eq("isPublished", true))
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else if (publication === "unpublished") {
      page = await ctx.db
        .query("products")
        .withIndex("by_published", (q) => q.eq("isPublished", false))
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    } else {
      page = await ctx.db
        .query("products")
        .withIndex("by_creation_time")
        .order(sort === "oldest" ? "asc" : "desc")
        .paginate(args.paginationOpts);
    }

    const categoryRows = new Map<
      string,
      {
        id: (typeof page.page)[number]["categoryId"];
        name: string;
        slug: string;
      }
    >();
    const filtered = [];
    for (const p of page.page) {
      if (stock === "in_stock" && p.stock <= 0) continue;
      if (stock === "out_of_stock" && p.stock > 0) continue;
      if (offers === "offers" && !p.isOffer) continue;
      if (offers === "not_offers" && p.isOffer) continue;
      let category = categoryRows.get(p.categoryId);
      if (!category) {
        const row = await ctx.db.get("categories", p.categoryId);
        if (!row) continue;
        category = { id: row._id, name: row.name, slug: row.slug };
        categoryRows.set(p.categoryId, category);
      }
      const primary = [...p.images]
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .find((image) => image.isPrimary);
      filtered.push({
        id: p._id,
        name: p.name,
        slug: p.slug,
        price: p.price,
        oldPrice: p.oldPrice,
        stock: p.stock,
        isPublished: p.isPublished,
        isActive: p.isActive,
        status: p.isPublished ? ("published" as const) : ("draft" as const),
        isOffer: p.isOffer,
        available: p.stock > 0,
        category,
        primaryImage: primary
          ? {
              url: primary.secureUrl,
              alt: primary.alt,
              width: primary.width,
              height: primary.height,
            }
          : undefined,
      });
    }
    return {
      page: filtered,
      isDone: page.isDone,
      continueCursor: page.continueCursor,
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
