"use node";

import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalAction } from "./_generated/server";
import {
  encodeCloudinaryPublicIdPath,
  verifyCloudinaryAsset,
  type ProviderAsset,
} from "./mediaVerification";

function basicAuth(apiKey: string, apiSecret: string) {
  const bytes = new TextEncoder().encode(`${apiKey}:${apiSecret}`);
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    output += alphabet[b0 >> 2];
    output += alphabet[((b0 & 3) << 4) | (b1 >> 4)];
    output +=
      i + 1 < bytes.length ? alphabet[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    output += i + 2 < bytes.length ? alphabet[b2 & 63] : "=";
  }
  return `Basic ${output}`;
}

export const finalizeUpload = action({
  args: {
    ticketId: v.id("mediaAssets"),
    publicId: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ assetId: string; status: "verified" }> => {
    await ctx.runQuery(internal.media.requireAdminQuery, {});
    const ticket = await ctx.runMutation(
      internal.media.beginFinalization,
      args,
    );
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const publicIds = [
        ticket.publicId,
        ...(ticket.legacyPublicId ? [ticket.legacyPublicId] : []),
      ];
      let response: Response | null = null;
      let lookupStatus = 0;
      for (const publicId of publicIds) {
        const encodedPublicId = encodeCloudinaryPublicIdPath(publicId);
        const candidate = await fetch(
          `https://api.cloudinary.com/v1_1/${ticket.cloudName}/resources/image/upload/${encodedPublicId}`,
          {
            headers: {
              Authorization: basicAuth(ticket.apiKey, ticket.apiSecret),
            },
            signal: controller.signal,
          },
        );
        lookupStatus = candidate.status;
        if (candidate.ok) {
          response = candidate;
          break;
        }
        if (candidate.status !== 404) {
          response = candidate;
          break;
        }
      }
      if (!response?.ok) {
        const code =
          lookupStatus === 404
            ? "MEDIA_PROVIDER_NOT_FOUND"
            : "MEDIA_PROVIDER_ERROR";
        await ctx.runMutation(internal.media.failFinalization, {
          assetId: ticket.assetId,
          code,
        });
        throw new ConvexError({ code });
      }
      const provider = (await response.json()) as ProviderAsset;
      let verified;
      try {
        verified = verifyCloudinaryAsset(
          {
            cloudName: ticket.cloudName,
            publicId: ticket.publicId,
            legacyPublicId: ticket.legacyPublicId,
            folder: ticket.folder,
          },
          provider,
        );
      } catch (error) {
        const code =
          error instanceof ConvexError
            ? ((error.data as { code?: string }).code ??
              "MEDIA_VERIFICATION_FAILED")
            : "MEDIA_VERIFICATION_FAILED";
        await ctx.runMutation(internal.media.failFinalization, {
          assetId: ticket.assetId,
          code,
        });
        throw error;
      }
      await ctx.runMutation(internal.media.completeFinalization, {
        assetId: ticket.assetId,
        ...verified,
      });
      return { assetId: ticket.assetId, status: "verified" };
    } catch (error) {
      if (error instanceof ConvexError) throw error;
      await ctx.runMutation(internal.media.failFinalization, {
        assetId: ticket.assetId,
        code: "MEDIA_PROVIDER_TIMEOUT",
      });
      throw new ConvexError({ code: "MEDIA_PROVIDER_TIMEOUT" });
    } finally {
      clearTimeout(timeout);
    }
  },
});

export const reconcileFailedAssets = internalAction({
  args: {},
  handler: async (ctx): Promise<{ processed: number }> => {
    const assets = await ctx.runQuery(internal.media.listFailedAssets, {});
    let processed = 0;
    for (const asset of assets) {
      if (asset.attemptCount >= 3) continue;
      const context = await ctx.runQuery(internal.media.reconcileAssetContext, {
        assetId: asset._id,
      });
      if (!context) continue;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${context.cloudName}/resources/image/upload/${encodeURIComponent(context.publicId)}`,
          {
            headers: {
              Authorization: basicAuth(context.apiKey, context.apiSecret),
            },
            signal: controller.signal,
          },
        );
        if (!response.ok) continue;
        const provider = (await response.json()) as ProviderAsset;
        const verified = verifyCloudinaryAsset(
          {
            cloudName: context.cloudName,
            publicId: context.publicId,
            folder: context.folder,
          },
          provider,
        );
        await ctx.runMutation(internal.media.completeReconciliation, {
          assetId: asset._id,
          ...verified,
        });
        processed++;
      } catch {
        await ctx.runMutation(internal.media.retryReconciliation, {
          assetId: asset._id,
          code: "MEDIA_RECONCILIATION_ERROR",
        });
      } finally {
        clearTimeout(timeout);
      }
    }
    return { processed };
  },
});

export const processDeletionRequests = internalAction({
  args: { requestId: v.optional(v.id("mediaDeletionRequests")) },
  handler: async (ctx, args): Promise<{ processed: number }> => {
    const requests = await ctx.runQuery(
      internal.media.listDeletionRequests,
      args,
    );
    if (!requests.length) return { processed: 0 };
    const provider = await ctx.runQuery(
      internal.media.deletionProviderContext,
      {},
    );
    let processed = 0;
    for (const request of requests) {
      const safe = await ctx.runQuery(internal.media.canProcessDeletion, {
        id: request._id,
      });
      if (!safe) continue;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${request.cloudName}/image/destroy`,
          {
            method: "POST",
            headers: {
              Authorization: basicAuth(provider.apiKey, provider.apiSecret),
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              public_id: request.publicId,
              invalidate: "true",
            }).toString(),
            signal: controller.signal,
          },
        );
        if (!response.ok) {
          await ctx.runMutation(internal.media.failDeletion, {
            requestId: request._id,
            code: "MEDIA_PROVIDER_ERROR",
          });
        } else {
          const data = (await response.json()) as { result?: string };
          if (data.result === "ok" || data.result === "not found") {
            await ctx.runMutation(internal.media.completeDeletion, {
              requestId: request._id,
            });
          } else {
            await ctx.runMutation(internal.media.failDeletion, {
              requestId: request._id,
              code: "MEDIA_AMBIGUOUS_RESPONSE",
            });
          }
        }
        processed++;
      } catch {
        await ctx.runMutation(internal.media.failDeletion, {
          requestId: request._id,
          code: "MEDIA_PROVIDER_TIMEOUT",
        });
      } finally {
        clearTimeout(timeout);
      }
    }
    return { processed };
  },
});
