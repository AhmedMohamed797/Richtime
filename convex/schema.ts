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
});
