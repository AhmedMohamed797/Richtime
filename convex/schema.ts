import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryIconIds } from "../shared/categories";

const image = v.object({
  publicId: v.string(),
  secureUrl: v.string(),
  thumbnailUrl: v.optional(v.string()),
  width: v.number(),
  height: v.number(),
  alt: v.optional(v.string()),
  isPrimary: v.boolean(),
  sortOrder: v.number(),
});

export default defineSchema({
  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    image: v.optional(image),
    icon: v.optional(v.union(...categoryIconIds.map((id) => v.literal(id)))),
    isActive: v.boolean(),
    sortOrder: v.number(),
    updatedAt: v.number(),
  }),
  products: defineTable({
    categoryId: v.id("categories"),
    name: v.string(),
    normalizedName: v.string(),
    slug: v.string(),
    description: v.string(),
    price: v.number(),
    oldPrice: v.optional(v.number()),
    stock: v.number(),
    colors: v.array(v.string()),
    images: v.array(image),
    amazonUrl: v.optional(v.string()),
    jumiaUrl: v.optional(v.string()),
    isOffer: v.boolean(),
    isActive: v.boolean(),
    isPublished: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }),
  siteSettings: defineTable({
    key: v.literal("site"),
    bannerImage: v.optional(image),
    bannerTitle: v.optional(v.string()),
    whatsappNumber: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    socialLinks: v.optional(
      v.array(v.object({ label: v.string(), url: v.string() })),
    ),
    updatedAt: v.number(),
  }),
});
