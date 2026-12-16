import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { query } from "./_generated/server";
import { publicSettings } from "./publicRead";
import { readMode } from "./readState";
import { requireAdmin } from "./authz";
import { settingsFields } from "./fields";
import { saveSettingsDomain } from "./catalog";
import { protectedCatalogMutation } from "./catalogDomain";
import { canAttachMediaAsset } from "./mediaVerification";

export const saveAdmin = protectedCatalogMutation({
  args: {
    data: v.object(settingsFields),
    expectedUpdatedAt: v.optional(v.union(v.number(), v.null())),
    bannerAssetId: v.optional(v.union(v.id("mediaAssets"), v.null())),
    bannerAlt: v.optional(v.string()),
  },
  handler: async (
    ctx,
    { data, expectedUpdatedAt, bannerAssetId, bannerAlt },
    _media,
    adminId,
  ) => {
    const rows = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .take(2);
    const current = rows.length === 1 ? rows[0] : undefined;
    if (
      rows.length <= 1 &&
      expectedUpdatedAt !== undefined &&
      (current?.updatedAt ?? null) !== expectedUpdatedAt
    )
      throw new ConvexError({ code: "STALE_SETTINGS" });
    if (
      data.bannerImage &&
      bannerAssetId === undefined &&
      (data.bannerImage.publicId !== current?.bannerImage?.publicId ||
        data.bannerImage.secureUrl !== current.bannerImage.secureUrl)
    )
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
    let bannerImage = data.bannerImage ? current?.bannerImage : undefined;
    if (bannerAssetId !== undefined && rows.length <= 1) {
      if (bannerAssetId === null) {
        bannerImage = undefined;
      } else {
        const asset = await ctx.db.get("mediaAssets", bannerAssetId);
        const alreadyAttached =
          asset?.status === "attached" &&
          asset.referenceType === "settings" &&
          asset.referenceId === "site" &&
          asset.referenceCount > 0 &&
          asset.ownerUserId === adminId;
        if (
          !asset ||
          asset.ownerUserId !== adminId ||
          asset.assetType !== "banner" ||
          !(
            (canAttachMediaAsset(asset.status, asset.referenceCount) &&
              asset.referenceType === undefined &&
              asset.referenceId === undefined) ||
            alreadyAttached
          ) ||
          !asset.providerAssetId ||
          !asset.providerVersion ||
          !asset.secureUrl ||
          !asset.width ||
          !asset.height
        )
          throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
        if (!alreadyAttached) await ctx.write.attachSettingsBanner(asset._id);
        bannerImage = {
          publicId: asset.publicId,
          secureUrl: asset.secureUrl,
          width: asset.width,
          height: asset.height,
          alt: bannerAlt?.trim() ? bannerAlt.trim() : undefined,
          isPrimary: true,
          sortOrder: 0,
        };
      }
    }
    const id = await saveSettingsDomain(ctx, {
      data: { ...data, bannerImage },
    });
    const previousBannerPublicId = current?.bannerImage?.publicId;
    // A successful replacement or removal detaches the previous banner. Release
    // its settings reservation and hand it to the shared banner cleanup worker,
    // which deletes it only after the upload grace period and only while it is
    // unreferenced. Failed saves throw above and never reach this block.
    if (
      previousBannerPublicId &&
      previousBannerPublicId !== bannerImage?.publicId
    ) {
      const detached = await ctx.write.detachSettingsBanner(
        previousBannerPublicId,
        adminId,
      );
      if (detached)
        await ctx.scheduler.runAfter(0, internal.media.cleanupDetachedBanner, {
          assetId: detached,
        });
    }
    const saved = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    return { id, updatedAt: saved?.updatedAt ?? current?.updatedAt ?? 0 };
  },
});

const adminSettings = v.union(
  v.object({
    id: v.id("siteSettings"),
    bannerTitle: v.optional(v.string()),
    bannerImage: settingsFields.bannerImage,
    bannerAssetId: v.optional(v.id("mediaAssets")),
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
    const admin = await requireAdmin(ctx);
    const s = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    if (!s) return null;
    const asset = s.bannerImage
      ? await ctx.db
          .query("mediaAssets")
          .withIndex("by_public_id", (q) =>
            q.eq("publicId", s.bannerImage!.publicId),
          )
          .unique()
      : null;
    return {
      id: s._id,
      bannerTitle: s.bannerTitle,
      bannerImage: s.bannerImage,
      bannerAssetId:
        asset?.ownerUserId === admin.userId ? asset._id : undefined,
      phone: s.phone,
      whatsappNumber: s.whatsappNumber,
      email: s.email,
      socialLinks: s.socialLinks,
      updatedAt: s.updatedAt,
    };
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
