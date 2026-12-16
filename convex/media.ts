import { ConvexError, v, type Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { env } from "./_generated/server";
import { requireAdmin } from "./authz";
import { signCloudinaryUpload } from "./mediaCrypto";
import {
  canAttachMediaAsset,
  canFinalizeMediaTicket,
  canRetryProviderLookup,
  verifyCloudinaryAsset,
} from "./mediaVerification";

const ASSET_LIMIT_BYTES = 500 * 1024;
const MAX_DIMENSION = 4096;
const AUTHORIZATION_MS = 10 * 60 * 1000;
const SIGNATURE_MS = 60 * 60 * 1000;

export function requireCloudinaryConfig() {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
  const uploadFolder = env.CLOUDINARY_UPLOAD_FOLDER?.trim();
  if (!cloudName || !apiKey || !apiSecret || !uploadFolder)
    throw new ConvexError({ code: "CLOUDINARY_NOT_CONFIGURED" });
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName))
    throw new ConvexError({ code: "CLOUDINARY_CONFIG_INVALID" });
  if (
    uploadFolder.length > 120 ||
    uploadFolder.startsWith("/") ||
    uploadFolder.endsWith("/") ||
    /[\\:\s]/u.test(uploadFolder)
  )
    throw new ConvexError({ code: "CLOUDINARY_FOLDER_INVALID" });
  return { cloudName, apiKey, apiSecret, uploadFolder };
}

export const requireAdminQuery = internalQuery({
  args: {},
  handler: async (ctx) => requireAdmin(ctx),
});

export const authorizeUpload = mutation({
  args: {
    assetType: v.union(
      v.literal("product"),
      v.literal("category"),
      v.literal("banner"),
    ),
    purpose: v.union(v.literal("upload"), v.literal("replacement")),
    replacementOf: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const config = requireCloudinaryConfig();
    const now = Date.now();
    const bucketStart = now - 10 * 60 * 1000;
    const recent = await ctx.db
      .query("mediaAssets")
      .withIndex("by_owner_created", (q) =>
        q.eq("ownerUserId", admin.userId).gte("createdAt", bucketStart),
      )
      .take(10);
    if (recent.length >= 10)
      throw new ConvexError({ code: "MEDIA_RATE_LIMIT" });
    const active = await ctx.db
      .query("mediaAssets")
      .withIndex("by_owner_status", (q) =>
        q.eq("ownerUserId", admin.userId).eq("status", "pending"),
      )
      .take(13);
    if (active.length >= 12)
      throw new ConvexError({ code: "MEDIA_PENDING_LIMIT" });
    if (args.purpose === "replacement" && !args.replacementOf)
      throw new ConvexError({ code: "MEDIA_REPLACEMENT_REQUIRED" });

    const ticketId = await ctx.db.insert("mediaAssets", {
      ticketId: "pending",
      publicId: "pending",
      cloudName: config.cloudName,
      environment: config.uploadFolder,
      ownerUserId: admin.userId,
      assetType: args.assetType,
      purpose: args.purpose,
      status: "pending",
      folder: config.uploadFolder,
      authorizationExpiresAt: now + AUTHORIZATION_MS,
      signatureExpiresAt: now + SIGNATURE_MS,
      signatureIssuedAt: now,
      replacementOf: args.replacementOf,
      referenceCount: 0,
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const publicId = `${config.uploadFolder}/${ticketId}`;
    await ctx.db.patch(ticketId, {
      ticketId: ticketId,
      publicId,
      updatedAt: now,
    });
    // A browser can disappear before receiving the ticket or finalizing a file.
    if (args.assetType !== "banner")
      await ctx.scheduler.runAfter(
        UPLOAD_GRACE_MS,
        internal.media.cleanupProductUpload,
        {
          assetId: ticketId,
        },
      );
    if (args.assetType === "banner")
      await ctx.scheduler.runAfter(
        UPLOAD_GRACE_MS,
        internal.media.cleanupDetachedBanner,
        {
          assetId: ticketId,
        },
      );
    const timestamp = Math.floor(now / 1000);
    const signature = signCloudinaryUpload(
      config.apiSecret,
      timestamp,
      config.uploadFolder,
      publicId,
    );
    return {
      ticketId,
      publicId,
      cloudName: config.cloudName,
      apiKey: config.apiKey,
      timestamp,
      signature,
      signatureExpiresAt: now + SIGNATURE_MS,
      authorizationExpiresAt: now + AUTHORIZATION_MS,
      folder: config.uploadFolder,
      allowedFormats: ["jpg", "jpeg", "png", "webp"],
      endpoint: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    };
  },
});

export const beginFinalization = internalMutation({
  args: {
    ticketId: v.id("mediaAssets"),
    publicId: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.ticketId);
    if (!asset) throw new ConvexError({ code: "MEDIA_TICKET_NOT_FOUND" });
    if (asset.ownerUserId !== admin.userId)
      throw new ConvexError({ code: "UNAUTHORIZED_ADMIN" });
    const config = requireCloudinaryConfig();
    const error = canFinalizeMediaTicket(
      asset.status,
      args.publicId,
      asset.publicId,
      asset.authorizationExpiresAt,
      Date.now(),
    );
    if (error) throw new ConvexError({ code: error });
    if (asset.consumedAt !== undefined)
      throw new ConvexError({ code: "MEDIA_TICKET_CONSUMED" });
    if (
      asset.cloudName !== config.cloudName ||
      asset.environment !== config.uploadFolder ||
      asset.folder !== config.uploadFolder ||
      asset.publicId !== config.uploadFolder + "/" + asset._id
    )
      throw new ConvexError({ code: "MEDIA_PUBLIC_ID_MISMATCH" });
    await ctx.db.patch(asset._id, {
      status: "verifying",
      consumedAt: Date.now(),
      updatedAt: Date.now(),
      attemptCount: asset.attemptCount + 1,
    });
    return {
      publicId: asset.publicId,
      folder: asset.folder,
      cloudName: config.cloudName,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      assetId: asset._id,
      replacementOf: asset.replacementOf,
    };
  },
});

export const completeFinalization = internalMutation({
  args: {
    assetId: v.id("mediaAssets"),
    providerPublicId: v.string(),
    providerAssetId: v.string(),
    providerVersion: v.number(),
    format: v.string(),
    bytes: v.number(),
    width: v.number(),
    height: v.number(),
    secureUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.ownerUserId !== admin.userId)
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (asset.status !== "verifying")
      throw new ConvexError({ code: "MEDIA_FINALIZATION_STATE" });
    if (
      Date.now() >= asset.authorizationExpiresAt ||
      args.providerPublicId !== asset.publicId
    ) {
      await ctx.db.patch(asset._id, {
        status: "expired",
        updatedAt: Date.now(),
      });
      return false;
    }
    await ctx.db.patch(asset._id, {
      status: "verified",
      publicId: args.providerPublicId,
      providerAssetId: args.providerAssetId,
      providerVersion: args.providerVersion,
      format: args.format,
      bytes: args.bytes,
      width: args.width,
      height: args.height,
      secureUrl: args.secureUrl,
      updatedAt: Date.now(),
    });
    return true;
  },
});

export const failFinalization = internalMutation({
  args: {
    assetId: v.id("mediaAssets"),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.status !== "verifying") return;
    await ctx.db.patch(asset._id, {
      status: "failed",
      lastErrorCode: args.code,
      retryAt: Date.now() + 60 * 1000,
      updatedAt: Date.now(),
    });
  },
});

export const listFailedAssets = internalQuery({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    return ctx.db
      .query("mediaAssets")
      .withIndex("by_status_retry", (q) =>
        q.eq("status", "failed").lte("retryAt", now),
      )
      .take(10);
  },
});

export const reconcileAssetContext = internalQuery({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, args) => {
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset) return null;
    const config = requireCloudinaryConfig();
    if (
      !canRetryProviderLookup(asset, Date.now()) ||
      asset.cloudName !== config.cloudName ||
      asset.environment !== config.uploadFolder ||
      asset.folder !== config.uploadFolder ||
      asset.publicId !== config.uploadFolder + "/" + asset._id
    )
      return null;
    return {
      publicId: asset.publicId,
      folder: asset.folder,
      cloudName: config.cloudName,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      attemptCount: asset.attemptCount,
    };
  },
});

export const completeReconciliation = internalMutation({
  args: {
    assetId: v.id("mediaAssets"),
    providerPublicId: v.string(),
    providerAssetId: v.string(),
    providerVersion: v.number(),
    format: v.string(),
    bytes: v.number(),
    width: v.number(),
    height: v.number(),
    secureUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (
      !asset ||
      asset.ownerUserId !== admin.userId ||
      asset.publicId !== args.providerPublicId ||
      !canRetryProviderLookup(asset, Date.now())
    )
      return;
    await ctx.db.patch(asset._id, {
      status: "verified",
      publicId: args.providerPublicId,
      attemptCount: asset.attemptCount + 1,
      providerAssetId: args.providerAssetId,
      providerVersion: args.providerVersion,
      format: args.format,
      bytes: args.bytes,
      width: args.width,
      height: args.height,
      secureUrl: args.secureUrl,
      lastErrorCode: undefined,
      updatedAt: Date.now(),
    });
  },
});

export const retryReconciliation = internalMutation({
  args: {
    assetId: v.id("mediaAssets"),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.status !== "failed") return;
    const attemptCount = asset.attemptCount + 1;
    await ctx.db.patch(asset._id, {
      attemptCount,
      lastErrorCode: args.code,
      retryAt: Date.now() + 5 * 60 * 1000,
      updatedAt: Date.now(),
    });
  },
});

export const galleryInput = v.array(
  v.object({
    assetId: v.id("mediaAssets"),
    isPrimary: v.boolean(),
    alt: v.optional(v.string()),
  }),
);

export async function productReferences(
  db: Pick<DatabaseReader, "query">,
  product: Doc<"products">,
) {
  return db
    .query("mediaAssets")
    .withIndex("by_reference", (q) =>
      q.eq("referenceType", "product").eq("referenceId", product._id),
    )
    .take(7);
}

export function verifiedImage(
  asset: Doc<"mediaAssets">,
  owner: Id<"users">,
  type: "product" | "category" = "product",
) {
  const config = requireCloudinaryConfig();
  if (
    asset.ownerUserId !== owner ||
    asset.assetType !== type ||
    asset.cloudName !== config.cloudName ||
    asset.environment !== config.uploadFolder ||
    asset.folder !== config.uploadFolder ||
    !asset.publicId.startsWith(config.uploadFolder + "/")
  )
    throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
  const verified = verifyCloudinaryAsset(asset, {
    public_id: asset.publicId,
    asset_id: asset.providerAssetId,
    version: asset.providerVersion ?? 0,
    resource_type: "image",
    format: asset.format ?? "",
    bytes: asset.bytes ?? 0,
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    secure_url: asset.secureUrl ?? "",
    folder: asset.folder,
  });
  const path = decodeURIComponent(new URL(verified.secureUrl).pathname);
  if (!path.endsWith("/" + asset.publicId + "." + verified.format))
    throw new ConvexError({ code: "MEDIA_SECURE_URL_INVALID" });
  return verified;
}

// Bound to the same protected mutation as the product and compact projection.
export function productMedia(ctx: MutationCtx, owner: Id<"users">) {
  return async (
    previous: Doc<"products"> | null,
    gallery: Infer<typeof galleryInput> | undefined,
    expectedUpdatedAt?: number,
  ) => {
    const refs = previous ? await productReferences(ctx.db, previous) : [];
    const current = previous?.images ?? [];
    const old = new Map(refs.map((asset) => [asset.publicId, asset]));
    if (
      refs.length > 6 ||
      refs.length !== current.length ||
      new Set(current.map((image) => image.publicId)).size !== current.length ||
      old.size !== refs.length ||
      current.some((image) => {
        const asset = old.get(image.publicId);
        return (
          !asset ||
          asset.status !== "attached" ||
          asset.referenceCount !== 1 ||
          asset.secureUrl !== image.secureUrl
        );
      })
    )
      throw new ConvexError({ code: "PRODUCT_HAS_MEDIA" });
    const checkVersion =
      gallery !== undefined ||
      refs.length > 0 ||
      expectedUpdatedAt !== undefined;
    if (previous && checkVersion && previous.updatedAt !== expectedUpdatedAt)
      throw new ConvexError({ code: "STALE_PRODUCT" });

    const next =
      gallery ??
      current.map(({ publicId, alt, isPrimary }) => ({
        assetId: old.get(publicId)!._id,
        alt,
        isPrimary,
      }));
    if (next.length > 6) throw new ConvexError({ code: "IMAGE_LIMIT" });
    const ids = new Set(next.map((item) => item.assetId));
    if (ids.size !== next.length)
      throw new ConvexError({ code: "DUPLICATE_IMAGE" });
    const removed = refs.filter((asset) => !ids.has(asset._id));
    const added: Doc<"mediaAssets">[] = [];

    async function check(asset: Doc<"mediaAssets">) {
      const metadata = verifiedImage(asset, owner);
      const unique = await ctx.db
        .query("mediaAssets")
        .withIndex("by_public_id", (q) => q.eq("publicId", asset.publicId))
        .unique();
      const deletion = await ctx.db
        .query("mediaDeletionRequests")
        .withIndex("by_asset", (q) => q.eq("assetId", asset._id))
        .first();
      if (unique?._id !== asset._id || deletion)
        throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
      return metadata;
    }

    for (const asset of removed) await check(asset);
    const images = [];
    for (const [sortOrder, item] of next.entries()) {
      const asset = await ctx.db.get("mediaAssets", item.assetId);
      if (!asset) throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
      const { width, height, secureUrl } = await check(asset);
      if (old.get(asset.publicId)?._id !== asset._id) {
        if (
          !canAttachMediaAsset(asset.status, asset.referenceCount) ||
          asset.referenceId !== undefined ||
          asset.referenceType !== undefined
        )
          throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
        if (
          asset.purpose === "replacement" &&
          !removed.some(
            (r) =>
              r._id === asset.replacementOf ||
              r.publicId === asset.replacementOf,
          )
        )
          throw new ConvexError({ code: "MEDIA_REPLACEMENT_REQUIRED" });
        added.push(asset);
      }
      images.push({
        publicId: asset.publicId,
        width,
        height,
        secureUrl,
        sortOrder,
        isPrimary: item.isPrimary,
        alt: item.alt,
      });
    }
    return {
      images,
      async commit(id: Id<"products">) {
        for (const asset of added)
          await ctx.db.patch(asset._id, {
            status: "attached",
            referenceCount: 1,
            referenceType: "product",
            referenceId: id,
            updatedAt: Date.now(),
          });
        for (const asset of removed) await enqueueDeletion(ctx, asset);
      },
    };
  };
}

export const reserveAttachment = mutation({
  args: {
    assetId: v.id("mediaAssets"),
    referenceType: v.union(
      v.literal("product"),
      v.literal("category"),
      v.literal("settings"),
    ),
    referenceId: v.string(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (
      !asset ||
      asset.ownerUserId !== admin.userId ||
      args.referenceType !== "settings" ||
      args.referenceId !== "site" ||
      asset.assetType !== "banner" ||
      !asset.providerAssetId ||
      !asset.providerVersion ||
      asset.referenceType !== undefined ||
      asset.referenceId !== undefined ||
      !canAttachMediaAsset(asset.status, asset.referenceCount)
    )
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
    await ctx.db.patch(asset._id, {
      status: "attached",
      referenceCount: asset.referenceCount + 1,
      referenceType: args.referenceType,
      referenceId: args.referenceId,
      updatedAt: Date.now(),
    });
    return { assetId: asset._id, duplicate: false };
  },
});

export const releaseAttachment = mutation({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.ownerUserId !== admin.userId)
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (
      asset.assetType !== "banner" ||
      (asset.referenceType !== undefined && asset.referenceType !== "settings")
    )
      throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
    if (asset.assetType === "banner") {
      const settings = await ctx.db
        .query("siteSettings")
        .withIndex("by_key", (q) => q.eq("key", "site"))
        .unique();
      if (settings?.bannerImage?.publicId === asset.publicId)
        throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
    }
    if (asset.referenceCount <= 0) return;
    const count = asset.referenceCount - 1;
    await ctx.db.patch(asset._id, {
      status: count === 0 ? "verified" : "attached",
      referenceCount: count,
      referenceType: count === 0 ? undefined : asset.referenceType,
      referenceId: count === 0 ? undefined : asset.referenceId,
      updatedAt: Date.now(),
    });
  },
});

export const requestDeletion = mutation({
  args: { publicId: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (args.publicId.length > 255)
      throw new ConvexError({ code: "MEDIA_PUBLIC_ID_INVALID" });
    const asset = await ctx.db
      .query("mediaAssets")
      .withIndex("by_public_id", (q) => q.eq("publicId", args.publicId))
      .unique();
    if (!asset) throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (asset.ownerUserId !== admin.userId)
      throw new ConvexError({ code: "UNAUTHORIZED_ADMIN" });
    const config = requireCloudinaryConfig();
    if (
      asset.cloudName !== config.cloudName ||
      asset.environment !== config.uploadFolder ||
      !asset.publicId.startsWith(`${config.uploadFolder}/`)
    )
      throw new ConvexError({ code: "MEDIA_ASSET_NAMESPACE_MISMATCH" });
    if (
      asset.status === "attached" ||
      asset.referenceCount !== 0 ||
      asset.referenceId !== undefined ||
      asset.referenceType !== undefined ||
      (await hasDisplayReference(ctx.db, asset))
    )
      throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
    if (asset.status === "deleting")
      return { assetId: asset._id, duplicate: true };
    if (asset.status !== "verified")
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_VERIFIED" });
    return enqueueDeletion(ctx, asset);
  },
});

export async function enqueueDeletion(
  ctx: Pick<MutationCtx, "db" | "scheduler">,
  asset: Doc<"mediaAssets">,
) {
  const existing = await ctx.db
    .query("mediaDeletionRequests")
    .withIndex("by_asset", (q) => q.eq("assetId", asset._id))
    .take(2);
  if (existing.length > 0) return { assetId: asset._id, duplicate: true };
  const now = Date.now();
  const due = Math.max(now, asset.signatureExpiresAt + 1);
  const requestId = await ctx.db.insert("mediaDeletionRequests", {
    assetId: asset._id,
    publicId: asset.publicId,
    cloudName: asset.cloudName,
    environment: asset.environment,
    status: "pending",
    requestedBy: asset.ownerUserId,
    retryCount: 0,
    retryAt: due,
    createdAt: now,
    updatedAt: now,
  });
  await ctx.db.patch(asset._id, {
    status: "deleting",
    referenceCount: 0,
    referenceType: undefined,
    referenceId: undefined,
    updatedAt: now,
  });
  await ctx.scheduler.runAt(due, internal.mediaNode.processDeletionRequests, {
    requestId,
  });
  return { assetId: asset._id, duplicate: false };
}

// Shared grace period for uploads a browser never finalized. A banner that is
// no longer published or referenced is later cleaned up through the same
// deletion-request worker instead of staying attached forever.
const UPLOAD_GRACE_MS = 24 * 60 * 60 * 1000;

// Refresh only the editor's unattached, verified images. Never extend signing
// or authorization deadlines, change references or revive a deletion request.
export const keepProductUploads = mutation({
  args: { assetIds: v.array(v.id("mediaAssets")) },
  handler: async (ctx, { assetIds }) => {
    const { userId } = await requireAdmin(ctx);
    if (assetIds.length > 6) throw new ConvexError({ code: "IMAGE_LIMIT" });
    const now = Date.now();
    for (const id of new Set(assetIds)) {
      const asset = await ctx.db.get("mediaAssets", id);
      if (
        !asset ||
        asset.ownerUserId !== userId ||
        !canAttachMediaAsset(asset.status, asset.referenceCount) ||
        asset.referenceType !== undefined ||
        asset.referenceId !== undefined
      )
        throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
      verifiedImage(asset, userId);
      if (now - asset.updatedAt >= 60 * 60 * 1000)
        await ctx.db.patch(id, { updatedAt: now });
    }
  },
});

// Only the exact server-issued upload path is eligible, never a client URL.
// The deletion worker rechecks references and namespace before provider I/O.
export const cleanupProductUpload = internalMutation({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, { assetId }) => {
    const asset = await ctx.db.get("mediaAssets", assetId);
    const now = Date.now();
    if (
      !asset ||
      (asset.assetType !== "product" && asset.assetType !== "category") ||
      asset.ticketId !== assetId ||
      asset.publicId !== asset.folder + "/" + assetId ||
      asset.referenceCount !== 0 ||
      asset.referenceType !== undefined ||
      asset.referenceId !== undefined ||
      !["pending", "expired", "failed", "verified"].includes(asset.status) ||
      now <= asset.signatureExpiresAt ||
      now <= asset.authorizationExpiresAt
    )
      return;
    const lastUse =
      asset.status === "verified"
        ? Math.max(asset.createdAt, asset.updatedAt)
        : asset.createdAt;
    const due = lastUse + UPLOAD_GRACE_MS;
    if (now < due) {
      await ctx.scheduler.runAt(due, internal.media.cleanupProductUpload, {
        assetId,
      });
      return;
    }
    const config = requireCloudinaryConfig();
    if (
      asset.cloudName !== config.cloudName ||
      asset.folder !== config.uploadFolder ||
      asset.environment !== config.uploadFolder
    )
      return;
    await enqueueDeletion(ctx, asset);
  },
});

// Only a banner ticket can be cleaned up here. The asset must be detached, not
// published by settings, and past the shared upload grace period; anything else
// (active reservation, attached asset, in-flight deletion) is left untouched.
// Re-running this handler is safe: an existing deletion request short-circuits
// through enqueueDeletion and a deleting asset is not eligible again.
export const cleanupDetachedBanner = internalMutation({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, { assetId }) => {
    const asset = await ctx.db.get("mediaAssets", assetId);
    const now = Date.now();
    if (
      !asset ||
      asset.assetType !== "banner" ||
      asset.referenceCount !== 0 ||
      asset.referenceType !== undefined ||
      asset.referenceId !== undefined ||
      !["pending", "expired", "failed", "verified"].includes(asset.status)
    )
      return;
    const lastUse =
      asset.status === "verified"
        ? Math.max(asset.createdAt, asset.updatedAt)
        : asset.createdAt;
    const due = lastUse + UPLOAD_GRACE_MS;
    if (now < due) {
      await ctx.scheduler.runAt(due, internal.media.cleanupDetachedBanner, {
        assetId,
      });
      return;
    }
    const config = requireCloudinaryConfig();
    if (
      asset.cloudName !== config.cloudName ||
      asset.environment !== config.uploadFolder
    )
      return;
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    if (settings?.bannerImage?.publicId === asset.publicId) return;
    await enqueueDeletion(ctx, asset);
  },
});

export const abandonUpload = mutation({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.ownerUserId !== admin.userId)
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (asset.status === "attached" || asset.referenceCount > 0)
      throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
    if (asset.status !== "pending")
      throw new ConvexError({ code: "MEDIA_TICKET_CONSUMED" });
    await ctx.db.patch(asset._id, {
      status: "failed",
      lastErrorCode: "UPLOAD_ABANDONED",
      retryAt: Date.now() + 60 * 1000,
      updatedAt: Date.now(),
    });
  },
});

export const cleanupExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const rows = await ctx.db
      .query("mediaAssets")
      .withIndex("by_status_cleanup", (q) =>
        q.eq("status", "pending").lte("authorizationExpiresAt", now),
      )
      .take(20);
    for (const row of rows)
      await ctx.db.patch(row._id, {
        status: "expired",
        lastErrorCode: "MEDIA_TICKET_EXPIRED",
        updatedAt: now,
      });
    return rows.length;
  },
});

export const listDeletionRequests = internalQuery({
  args: { requestId: v.optional(v.id("mediaDeletionRequests")) },
  handler: async (ctx, { requestId }) => {
    const now = Date.now();
    if (requestId) {
      const request = await ctx.db.get("mediaDeletionRequests", requestId);
      return request?.status === "pending" && (request.retryAt ?? 0) <= now
        ? [request]
        : [];
    }
    return ctx.db
      .query("mediaDeletionRequests")
      .withIndex("by_status_retry", (q) =>
        q.eq("status", "pending").lte("retryAt", now),
      )
      .take(10);
  },
});

function pointsTo(
  image: Doc<"categories">["image"],
  asset: Doc<"mediaAssets">,
) {
  return (
    !!image &&
    (image.publicId === asset.publicId ||
      (!!asset.secureUrl &&
        (image.secureUrl === asset.secureUrl ||
          image.thumbnailUrl === asset.secureUrl)))
  );
}

async function hasDisplayReference(
  db: DatabaseReader,
  asset: Doc<"mediaAssets">,
) {
  const categories = await db.query("categories").take(101);
  const settings = await db.query("siteSettings").take(2);
  return (
    categories.length > 100 ||
    settings.length > 1 ||
    categories.some((c) => pointsTo(c.image, asset)) ||
    settings.some((s) => pointsTo(s.bannerImage, asset))
  );
}

// Embedded legacy product images have no reverse index. Walk bounded pages
// only in the deletion worker, while new attachments are blocked by status.
export const productReferencePage = internalQuery({
  args: { assetId: v.id("mediaAssets"), cursor: v.union(v.null(), v.string()) },
  handler: async ({ db }, { assetId, cursor }) => {
    const asset = await db.get("mediaAssets", assetId);
    if (!asset || asset.status !== "deleting")
      return { blocked: true, cursor: null };
    const page = await db.query("products").paginate({
      cursor,
      numItems: 64,
      maximumRowsRead: 64,
      maximumBytesRead: 512 * 1024,
    });
    return {
      blocked: page.page.some((p) => p.images.some((i) => pointsTo(i, asset))),
      cursor: page.isDone ? null : page.continueCursor,
    };
  },
});

async function safeDeletion(
  { db }: { db: DatabaseReader },
  request: Doc<"mediaDeletionRequests">,
) {
  const asset = await db.get("mediaAssets", request.assetId);
  const config = requireCloudinaryConfig();
  return (
    request.status === "pending" &&
    (request.retryAt ?? 0) <= Date.now() &&
    asset?.status === "deleting" &&
    Date.now() > asset.signatureExpiresAt &&
    !!asset.providerAssetId?.trim() &&
    Number.isSafeInteger(asset.providerVersion) &&
    (asset.providerVersion ?? 0) > 0 &&
    asset.folder === config.uploadFolder &&
    !(await hasDisplayReference(db, asset)) &&
    asset.referenceCount === 0 &&
    !asset.referenceId &&
    !asset.referenceType &&
    asset.ownerUserId === request.requestedBy &&
    asset.publicId === request.publicId &&
    asset.cloudName === request.cloudName &&
    asset.environment === request.environment &&
    asset.cloudName === config.cloudName &&
    asset.environment === config.uploadFolder &&
    asset.publicId.startsWith(config.uploadFolder + "/") &&
    (
      await db
        .query("mediaAssets")
        .withIndex("by_public_id", (q) => q.eq("publicId", asset.publicId))
        .unique()
    )?._id === asset._id
  );
}

export const canProcessDeletion = internalQuery({
  args: { id: v.id("mediaDeletionRequests") },
  handler: async (ctx, { id }): Promise<boolean> => {
    const request = await ctx.db.get("mediaDeletionRequests", id);
    return !!request && safeDeletion(ctx, request);
  },
});

export const deletionProviderContext = internalQuery({
  args: { id: v.id("mediaDeletionRequests") },
  handler: async (ctx, { id }) => {
    const request = await ctx.db.get("mediaDeletionRequests", id);
    if (!request || !(await safeDeletion(ctx, request))) return null;
    const asset = await ctx.db.get("mediaAssets", request.assetId);
    if (!asset?.providerAssetId || !asset.providerVersion) return null;
    const config = requireCloudinaryConfig();
    return {
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      assetId: asset.providerAssetId,
      version: asset.providerVersion,
    };
  },
});

export const completeDeletion = internalMutation({
  args: { requestId: v.id("mediaDeletionRequests") },
  handler: async (ctx, args) => {
    const request = await ctx.db.get("mediaDeletionRequests", args.requestId);
    if (!request) return;
    if (request.status === "completed") return;
    if (!(await safeDeletion(ctx, request))) return;
    const now = Date.now();
    await ctx.db.patch(request._id, { status: "completed", updatedAt: now });
    const asset = await ctx.db.get("mediaAssets", request.assetId);
    if (asset)
      await ctx.db.patch(asset._id, { status: "deleted", updatedAt: now });
  },
});

export const failDeletion = internalMutation({
  args: {
    requestId: v.id("mediaDeletionRequests"),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    const request = await ctx.db.get("mediaDeletionRequests", args.requestId);
    if (!request || request.status !== "pending") return;
    const now = Date.now();
    const retryCount = request.retryCount + 1;
    await ctx.db.patch(request._id, {
      status: retryCount >= 3 ? "failed" : "pending",
      retryCount,
      retryAt: now + 5 * 60 * 1000,
      lastErrorCode: args.code,
      updatedAt: now,
    });
    if (retryCount < 3)
      await ctx.scheduler.runAfter(
        300_000,
        internal.mediaNode.processDeletionRequests,
        { requestId: request._id },
      );
  },
});

export { ASSET_LIMIT_BYTES, MAX_DIMENSION };
