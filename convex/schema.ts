import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryFields, productFields, settingsFields } from "./fields";
export default defineSchema({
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
});
