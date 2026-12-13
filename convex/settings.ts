import { v } from "convex/values";
import { query } from "./_generated/server";
import { publicSettings } from "./publicRead";
import { readMode } from "./readState";
import { requireAdmin } from "./authz";
import { settingsFields } from "./fields";
import { saveSettingsDomain } from "./catalog";
import { protectedCatalogMutation } from "./catalogDomain";

export const saveAdmin = protectedCatalogMutation({
  args: { data: v.object(settingsFields) },
  handler: async (ctx, { data }) => saveSettingsDomain(ctx, { data }),
});

const adminSettings = v.union(
  v.object({
    id: v.id("siteSettings"),
    bannerTitle: v.optional(v.string()),
    bannerImage: settingsFields.bannerImage,
    phone: v.optional(v.string()),
    whatsappNumber: v.optional(v.string()),
    email: v.optional(v.string()),
    socialLinks: v.optional(
      v.array(v.object({ label: v.string(), url: v.string() })),
    ),
    updatedAt: v.number(),
  }),
  v.null(),
);

export const getAdmin = query({
  args: {},
  returns: adminSettings,
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const s = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    return s
      ? {
          id: s._id,
          bannerTitle: s.bannerTitle,
          bannerImage: s.bannerImage,
          phone: s.phone,
          whatsappNumber: s.whatsappNumber,
          email: s.email,
          socialLinks: s.socialLinks,
          updatedAt: s.updatedAt,
        }
      : null;
  },
});
export const getPublic = query({
  args: {},
  returns: v.union(publicSettings, v.null()),
  handler: async (ctx) => {
    if ((await readMode(ctx.db)) === "closed") return null;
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
