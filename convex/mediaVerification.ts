import { ConvexError } from "convex/values";

export type ProviderAsset = {
  public_id: string;
  asset_id?: string;
  version: number | string;
  resource_type: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  secure_url: string;
  folder?: string;
  asset_folder?: string;
};

export const MEDIA_MAX_BYTES = 500 * 1024;
export const MEDIA_MAX_DIMENSION = 4096;

export function canAttachMediaAsset(status: string, referenceCount: number) {
  return status === "verified" && referenceCount === 0;
}

export function canDeleteMediaAsset(status: string, referenceCount: number) {
  return (
    referenceCount === 0 &&
    status !== "attached" &&
    status !== "deleting" &&
    status !== "deleted"
  );
}

export function hasCloudinaryConfig(values: {
  cloudName?: string;
  apiKey?: string;
  apiSecret?: string;
  uploadFolder?: string;
}) {
  return Boolean(
    values.cloudName?.trim() &&
    values.apiKey?.trim() &&
    values.apiSecret?.trim() &&
    values.uploadFolder?.trim(),
  );
}

export function canFinalizeMediaTicket(
  status: string,
  publicId: string,
  expectedPublicId: string,
  expiresAt: number,
  now: number,
) {
  if (status !== "pending") return "MEDIA_TICKET_CONSUMED";
  if (publicId !== expectedPublicId) return "MEDIA_PUBLIC_ID_MISMATCH";
  if (now > expiresAt) return "MEDIA_TICKET_EXPIRED";
  return null;
}

export function canReconcileExpiredProviderAsset(
  status: string,
  lastErrorCode: string | undefined,
  publicIdMatches: boolean,
  ownerMatches: boolean,
) {
  return (
    ownerMatches &&
    publicIdMatches &&
    status === "failed" &&
    (lastErrorCode === "MEDIA_PROVIDER_NOT_FOUND" ||
      lastErrorCode === "MEDIA_PROVIDER_TIMEOUT")
  );
}

export function canRecheckVerifiedProviderAsset(
  status: string,
  publicIdMatches: boolean,
  ownerMatches: boolean,
  hasProviderAssetId: boolean,
  cloudMatches: boolean,
  environmentMatches: boolean,
  namespaceMatches: boolean,
) {
  return (
    status === "verified" &&
    publicIdMatches &&
    ownerMatches &&
    hasProviderAssetId &&
    cloudMatches &&
    environmentMatches &&
    namespaceMatches
  );
}

export function encodeCloudinaryPublicIdPath(publicId: string) {
  if (!publicId || publicId.startsWith("/") || publicId.endsWith("/"))
    throw new ConvexError({ code: "MEDIA_PUBLIC_ID_INVALID" });
  return publicId
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function verifyCloudinaryAsset(
  expected: {
    cloudName: string;
    publicId: string;
    legacyPublicId?: string;
    folder: string;
  },
  provider: ProviderAsset,
) {
  if (provider.resource_type !== "image")
    throw new ConvexError({ code: "MEDIA_RESOURCE_TYPE" });
  if (
    provider.public_id !== expected.publicId &&
    provider.public_id !== expected.legacyPublicId
  )
    throw new ConvexError({ code: "MEDIA_PUBLIC_ID_MISMATCH" });
  const providerFolder = provider.asset_folder ?? provider.folder;
  if (providerFolder !== expected.folder)
    throw new ConvexError({ code: "MEDIA_FOLDER_MISMATCH" });
  if (!provider.asset_id)
    throw new ConvexError({ code: "MEDIA_ASSET_ID_MISSING" });
  const version =
    typeof provider.version === "number"
      ? provider.version
      : Number.parseInt(provider.version, 10);
  if (!Number.isSafeInteger(version) || version <= 0)
    throw new ConvexError({ code: "MEDIA_VERSION_INVALID" });
  if (!["jpg", "jpeg", "png", "webp"].includes(provider.format))
    throw new ConvexError({ code: "MEDIA_FORMAT_INVALID" });
  if (
    !Number.isSafeInteger(provider.bytes) ||
    provider.bytes <= 0 ||
    provider.bytes > MEDIA_MAX_BYTES
  )
    throw new ConvexError({ code: "MEDIA_SIZE_LIMIT" });
  if (
    !Number.isSafeInteger(provider.width) ||
    !Number.isSafeInteger(provider.height) ||
    provider.width <= 0 ||
    provider.height <= 0 ||
    provider.width > MEDIA_MAX_DIMENSION ||
    provider.height > MEDIA_MAX_DIMENSION
  )
    throw new ConvexError({ code: "MEDIA_DIMENSION_LIMIT" });
  let url: URL;
  try {
    url = new URL(provider.secure_url);
  } catch {
    throw new ConvexError({ code: "MEDIA_SECURE_URL_INVALID" });
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    url.username ||
    url.password ||
    url.port ||
    !url.pathname.includes(`/image/upload/`)
  )
    throw new ConvexError({ code: "MEDIA_SECURE_URL_INVALID" });
  if (
    !url.pathname.startsWith(`/dl/${expected.cloudName}/`) &&
    !url.pathname.startsWith(`/${expected.cloudName}/image/upload/`)
  )
    throw new ConvexError({ code: "MEDIA_CLOUD_NAME_MISMATCH" });
  if (!decodeURIComponent(url.pathname).includes(provider.public_id))
    throw new ConvexError({ code: "MEDIA_SECURE_URL_INVALID" });
  return {
    providerPublicId: provider.public_id,
    providerAssetId: provider.asset_id,
    providerVersion: version,
    format: provider.format,
    bytes: provider.bytes,
    width: provider.width,
    height: provider.height,
    secureUrl: provider.secure_url,
  };
}
