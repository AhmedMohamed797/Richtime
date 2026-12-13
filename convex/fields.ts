import { v } from "convex/values";
import { categoryIconIds } from "../shared/categories";

export const image = v.object({
  publicId: v.string(),
  secureUrl: v.string(),
  thumbnailUrl: v.optional(v.string()),
  width: v.number(),
  height: v.number(),
  alt: v.optional(v.string()),
  isPrimary: v.boolean(),
  sortOrder: v.number(),
});
export const categoryFields = {
  name: v.string(),
  description: v.optional(v.string()),
  image: v.optional(image),
  icon: v.optional(v.union(...categoryIconIds.map((id) => v.literal(id)))),
  isActive: v.boolean(),
  sortOrder: v.number(),
};
export const productDraftFields = {
  categoryId: v.id("categories"),
  name: v.string(),
  description: v.string(),
  price: v.number(),
  oldPrice: v.optional(v.number()),
  stock: v.number(),
  colors: v.array(v.string()),
  amazonUrl: v.optional(v.string()),
  jumiaUrl: v.optional(v.string()),
  isOffer: v.boolean(),
};
export const productFields = {
  ...productDraftFields,
  images: v.array(image),
  isActive: v.boolean(),
};
export const settingsFields = {
  bannerImage: v.optional(image),
  bannerTitle: v.optional(v.string()),
  whatsappNumber: v.optional(v.string()),
  phone: v.optional(v.string()),
  email: v.optional(v.string()),
  socialLinks: v.optional(
    v.array(v.object({ label: v.string(), url: v.string() })),
  ),
};
