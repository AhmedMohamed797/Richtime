import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryFields, productFields, settingsFields } from "./fields";
import { readStateTable } from "./readState";
export default defineSchema({
  users: defineTable({
    googleId: v.string(),
    email: v.optional(v.string()),
    emailVerified: v.boolean(),
    name: v.optional(v.string()),
    picture: v.optional(v.string()),
  }).index("by_google_id", ["googleId"]),
  categories: defineTable({
    ...categoryFields,
    slug: v.string(),
    updatedAt: v.number(),
    syncCursor: v.optional(v.union(v.null(), v.string())),
  })
    .index("by_slug", ["slug"])
    .index("by_active_sort", ["isActive", "sortOrder"]),
  products: defineTable({
    ...productFields,
    slug: v.string(),
    normalizedName: v.string(),
    isPublished: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId"])
    .index("by_published", ["isPublished"])
    .index("by_category_published", ["categoryId", "isPublished"])
    .index("by_offer_published", ["isOffer", "isPublished"])
    .searchIndex("search_name", {
      searchField: "normalizedName",
      filterFields: ["isPublished", "categoryId"],
    }),
  siteSettings: defineTable({
    ...settingsFields,
    key: v.literal("site"),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
  productSummaries: defineTable({
    productId: v.id("products"),
    categoryId: productFields.categoryId,
    productCreationTime: v.number(),
    normalizedName: v.string(),
    isPublished: v.boolean(),
    grantId: v.optional(v.id("publicationGrants")),
    name: productFields.name,
    slug: v.string(),
    price: productFields.price,
    oldPrice: productFields.oldPrice,
    available: v.boolean(),
    isOffer: productFields.isOffer,
    thumbnailUrl: v.optional(v.string()),
    imageAlt: v.optional(v.string()),
  })
    .index("by_product", ["productId"])
    .index("by_published", ["isPublished", "productCreationTime", "productId"])
    .index("by_category_published", [
      "categoryId",
      "isPublished",
      "productCreationTime",
      "productId",
    ])
    .index("by_offer_published", [
      "isOffer",
      "isPublished",
      "productCreationTime",
      "productId",
    ])
    .searchIndex("search_name", {
      searchField: "normalizedName",
      filterFields: ["isPublished", "categoryId"],
    }),
  publicationGrants: defineTable({
    productId: v.id("products"),
    summaryId: v.id("productSummaries"),
    digest: v.string(),
  }).index("by_product", ["productId"]),
  catalogReadState: readStateTable,
  catalogStats: defineTable({
    key: v.literal("catalog"),
    status: v.union(
      v.literal("ready"),
      v.literal("stale"),
      v.literal("rebuilding"),
    ),
    revision: v.number(),
    totalProducts: v.number(),
    publishedProducts: v.number(),
    outOfStockProducts: v.number(),
    activeOffers: v.number(),
    updatedAt: v.number(),
  }),
  categoryStats: defineTable({
    categoryId: v.id("categories"),
    totalProducts: v.number(),
    publishedProducts: v.number(),
    publishedOffers: v.number(),
    updatedAt: v.number(),
  }).index("by_category", ["categoryId"]),
  catalogStatsTask: defineTable({
    key: v.literal("stats"),
    mode: v.union(v.literal("rebuild"), v.literal("verify")),
    cursor: v.union(v.null(), v.string()),
    startRevision: v.number(),
    processed: v.number(),
    totals: v.object({
      totalProducts: v.number(),
      publishedProducts: v.number(),
      outOfStockProducts: v.number(),
      activeOffers: v.number(),
    }),
    categories: v.array(
      v.object({
        categoryId: v.id("categories"),
        totalProducts: v.number(),
        publishedProducts: v.number(),
        publishedOffers: v.number(),
      }),
    ),
    updatedAt: v.number(),
  }),
  mediaAssets: defineTable({
    ticketId: v.string(),
    publicId: v.string(),
    cloudName: v.string(),
    environment: v.string(),
    ownerUserId: v.id("users"),
    assetType: v.union(
      v.literal("product"),
      v.literal("category"),
      v.literal("banner"),
    ),
    purpose: v.union(v.literal("upload"), v.literal("replacement")),
    status: v.union(
      v.literal("pending"),
      v.literal("verifying"),
      v.literal("uploaded"),
      v.literal("verified"),
      v.literal("attached"),
      v.literal("failed"),
      v.literal("expired"),
      v.literal("deleting"),
      v.literal("deleted"),
    ),
    folder: v.string(),
    authorizationExpiresAt: v.number(),
    signatureExpiresAt: v.number(),
    signatureIssuedAt: v.number(),
    consumedAt: v.optional(v.number()),
    replacementOf: v.optional(v.string()),
    targetId: v.optional(v.string()),
    providerAssetId: v.optional(v.string()),
    providerVersion: v.optional(v.number()),
    format: v.optional(v.string()),
    bytes: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    secureUrl: v.optional(v.string()),
    referenceCount: v.number(),
    referenceType: v.optional(
      v.union(
        v.literal("product"),
        v.literal("category"),
        v.literal("settings"),
      ),
    ),
    referenceId: v.optional(v.string()),
    attemptCount: v.number(),
    retryAt: v.optional(v.number()),
    lastErrorCode: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_public_id", ["publicId"])
    .index("by_reference", ["referenceType", "referenceId"])
    .index("by_ticket", ["ticketId"])
    .index("by_owner_status", ["ownerUserId", "status", "createdAt"])
    .index("by_owner_created", ["ownerUserId", "createdAt"])
    .index("by_status_cleanup", ["status", "authorizationExpiresAt"])
    .index("by_status_retry", ["status", "retryAt", "createdAt"]),
  mediaDeletionRequests: defineTable({
    assetId: v.id("mediaAssets"),
    publicId: v.string(),
    cloudName: v.string(),
    environment: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("running"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    requestedBy: v.id("users"),
    retryCount: v.number(),
    retryAt: v.optional(v.number()),
    lastErrorCode: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_asset", ["assetId"])
    .index("by_status_retry", ["status", "retryAt", "createdAt"]),
});
