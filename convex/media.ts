import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { env } from "./_generated/server";
import { requireAdmin } from "./authz";
import { signCloudinaryUpload } from "./mediaCrypto";
import {
  canReconcileExpiredProviderAsset,
  canRecheckVerifiedProviderAsset,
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
      .withIndex("by_owner_status", (q) =>
        q.eq("ownerUserId", admin.userId).eq("status", "pending"),
      )
      .filter((q) => q.gte(q.field("createdAt"), bucketStart))
      .take(11);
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
    const publicIdMatches = asset.publicId === args.publicId;
    const canRetryProviderLookup = canReconcileExpiredProviderAsset(
      asset.status,
      asset.lastErrorCode,
      publicIdMatches,
      true,
    );
    const canRecheckVerifiedAsset = canRecheckVerifiedProviderAsset(
      asset.status,
      publicIdMatches,
      true,
      Boolean(asset.providerAssetId),
      asset.cloudName === config.cloudName,
      asset.environment === config.uploadFolder,
      asset.publicId.startsWith(`${config.uploadFolder}/`),
    );
    if (
      asset.status !== "pending" &&
      !canRetryProviderLookup &&
      !canRecheckVerifiedAsset
    )
      throw new ConvexError({ code: "MEDIA_TICKET_CONSUMED" });
    if (!publicIdMatches)
      throw new ConvexError({ code: "MEDIA_PUBLIC_ID_MISMATCH" });
    if (
      Date.now() > asset.authorizationExpiresAt &&
      !canRetryProviderLookup &&
      !canRecheckVerifiedAsset
    )
      throw new ConvexError({ code: "MEDIA_TICKET_EXPIRED" });
    await ctx.db.patch(asset._id, {
      status: "verifying",
      consumedAt: Date.now(),
      updatedAt: Date.now(),
      attemptCount: asset.attemptCount + 1,
    });
    return {
      publicId: asset.publicId,
      legacyPublicId:
        asset.status === "failed" &&
        (asset.lastErrorCode === "MEDIA_PROVIDER_NOT_FOUND" ||
          asset.lastErrorCode === "MEDIA_PROVIDER_TIMEOUT")
          ? `${asset.folder}/${asset.publicId}`
          : undefined,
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
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset) throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (asset.status !== "verifying")
      throw new ConvexError({ code: "MEDIA_FINALIZATION_STATE" });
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
    if (!asset) return;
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
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.status !== "failed") return;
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
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset || asset.status !== "verified")
      throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
    if (
      asset.referenceCount > 0 &&
      asset.referenceType === args.referenceType &&
      asset.referenceId === args.referenceId
    )
      return { assetId: asset._id, duplicate: true };
    if (asset.referenceCount > 0 && asset.referenceId !== args.referenceId)
      throw new ConvexError({ code: "MEDIA_ASSET_MULTI_REFERENCE" });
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
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset) throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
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
    if (asset.status === "attached" || asset.referenceCount > 0)
      throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
    if (asset.status === "deleting")
      return { assetId: asset._id, duplicate: true };
    const existing = await ctx.db
      .query("mediaDeletionRequests")
      .withIndex("by_asset", (q) => q.eq("assetId", asset._id))
      .take(2);
    if (existing.length > 0) return { assetId: asset._id, duplicate: true };
    const now = Date.now();
    await ctx.db.insert("mediaDeletionRequests", {
      assetId: asset._id,
      publicId: asset.publicId,
      cloudName: asset.cloudName,
      environment: asset.environment,
      status: "pending",
      requestedBy: admin.userId,
      retryCount: 0,
      retryAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(asset._id, { status: "deleting", updatedAt: now });
    await ctx.scheduler.runAfter(
      0,
      internal.mediaNode.processDeletionRequests,
      {},
    );
    return { assetId: asset._id, duplicate: false };
  },
});

export const abandonUpload = mutation({
  args: { assetId: v.id("mediaAssets") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const asset = await ctx.db.get("mediaAssets", args.assetId);
    if (!asset) throw new ConvexError({ code: "MEDIA_ASSET_NOT_FOUND" });
    if (asset.status === "attached" || asset.referenceCount > 0)
      throw new ConvexError({ code: "MEDIA_ASSET_REFERENCED" });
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
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    return ctx.db
      .query("mediaDeletionRequests")
      .withIndex("by_status_retry", (q) =>
        q.eq("status", "pending").lte("retryAt", now),
      )
      .take(10);
  },
});

export const deletionProviderContext = internalQuery({
  args: {},
  handler: async () => {
    const config = requireCloudinaryConfig();
    return { apiKey: config.apiKey, apiSecret: config.apiSecret };
  },
});

export const completeDeletion = internalMutation({
  args: { requestId: v.id("mediaDeletionRequests") },
  handler: async (ctx, args) => {
    const request = await ctx.db.get("mediaDeletionRequests", args.requestId);
    if (!request) return;
    if (request.status === "completed") return;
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
    if (!request) return;
    const now = Date.now();
    const retryCount = request.retryCount + 1;
    await ctx.db.patch(request._id, {
      status: retryCount >= 3 ? "failed" : "pending",
      retryCount,
      retryAt: now + 5 * 60 * 1000,
      lastErrorCode: args.code,
      updatedAt: now,
    });
  },
});

export { ASSET_LIMIT_BYTES, MAX_DIMENSION };
