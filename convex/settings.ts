import { v } from "convex/values";
import { query } from "./_generated/server";
import { publicSettings } from "./publicRead";
export const getPublic = query({
  args: {},
  returns: v.union(publicSettings, v.null()),
  handler: async (ctx) => {
    const s = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    return s
      ? {
          bannerTitle: s.bannerTitle,
          bannerImageUrl: s.bannerImage?.secureUrl,
          bannerAlt: s.bannerImage?.alt,
          phone: s.phone,
          whatsappNumber: s.whatsappNumber,
          email: s.email,
          socialLinks: s.socialLinks,
        }
      : null;
  },
});
