import { describe, expect, it } from "vitest";
import { sha1Hex, signCloudinaryUpload } from "../../convex/mediaCrypto";
import { cloudinaryUploadPublicId } from "../../src/lib/image-upload";
import {
  canAttachMediaAsset,
  canDeleteMediaAsset,
  canFinalizeMediaTicket,
  canReconcileExpiredProviderAsset,
  canRecheckVerifiedProviderAsset,
  encodeCloudinaryPublicIdPath,
  hasCloudinaryConfig,
  verifyCloudinaryAsset,
  type ProviderAsset,
} from "../../convex/mediaVerification";

const expected = {
  cloudName: "richtime-test",
  publicId: "richtime/dev/mediaAssets-test",
  folder: "richtime/dev",
};

function provider(overrides: Partial<ProviderAsset> = {}): ProviderAsset {
  return {
    public_id: expected.publicId,
    asset_id: "provider-asset-id",
    version: 123456789,
    resource_type: "image",
    format: "webp",
    bytes: 240_000,
    width: 1600,
    height: 900,
    secure_url: `https://res.cloudinary.com/${expected.cloudName}/image/upload/v123456789/${expected.publicId}.webp`,
    folder: expected.folder,
    ...overrides,
  };
}

describe("Cloudinary media security", () => {
  it("encodes folder public-ID path segments for Admin API lookup", () => {
    expect(
      encodeCloudinaryPublicIdPath(
        "richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4",
      ),
    ).toBe("richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4");
  });

  it("keeps folder in asset_folder and sends only the ticket suffix as public_id", () => {
    expect(
      cloudinaryUploadPublicId(
        "richtime/dev",
        "richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4",
      ),
    ).toBe("k173v7egmpw78qkc2gq78hrneh8kyga4");
    expect(() =>
      cloudinaryUploadPublicId(
        "richtime/dev",
        "richtime/prod/k173v7egmpw78qkc2gq78hrneh8kyga4",
      ),
    ).toThrow();
  });

  it("recognizes only the exact legacy doubled-folder public ID", () => {
    expect(() =>
      verifyCloudinaryAsset(
        {
          ...expected,
          legacyPublicId:
            "richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4",
        },
        provider({
          public_id:
            "richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4",
          asset_folder: "richtime/dev",
          folder: undefined,
          secure_url:
            "https://res.cloudinary.com/richtime-test/image/upload/v123456789/richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4.webp",
        }),
      ),
    ).not.toThrow();
  });

  it("computes the standard SHA-1 digest used for Cloudinary signatures", () => {
    expect(sha1Hex("abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });
  it("creates stable allowlisted signed upload parameters", () => {
    const first = signCloudinaryUpload(
      "secret",
      1_700_000_000,
      expected.folder,
      expected.publicId,
    );
    const repeat = signCloudinaryUpload(
      "secret",
      1_700_000_000,
      expected.folder,
      expected.publicId,
    );
    expect(first).toMatch(/^[a-f0-9]{40}$/);
    expect(first).toBe(repeat);
  });

  it("verifies trusted provider metadata", () => {
    expect(verifyCloudinaryAsset(expected, provider())).toEqual({
      providerPublicId: expected.publicId,
      providerAssetId: "provider-asset-id",
      providerVersion: 123456789,
      format: "webp",
      bytes: 240_000,
      width: 1600,
      height: 900,
      secureUrl: provider().secure_url,
    });
  });

  it("rejects mismatched public id, namespace, and resource type", () => {
    expect(() =>
      verifyCloudinaryAsset(
        expected,
        provider({ public_id: "richtime/dev/other" }),
      ),
    ).toThrow();
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ folder: "richtime/prod" })),
    ).toThrow();
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ resource_type: "video" })),
    ).toThrow();
  });

  it("rejects missing asset id, invalid format, oversized assets, and dimensions", () => {
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ asset_id: undefined })),
    ).toThrow();
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ format: "svg" })),
    ).toThrow();
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ bytes: 501 * 1024 })),
    ).toThrow();
    expect(() =>
      verifyCloudinaryAsset(expected, provider({ width: 5000 })),
    ).toThrow();
  });

  it("rejects unauthorized delivery and mismatched cloud hosts", () => {
    expect(() =>
      verifyCloudinaryAsset(
        expected,
        provider({
          secure_url: "https://example.com/wrong",
        }),
      ),
    ).toThrow();
  });

  it("guards attachment and deletion race states", () => {
    expect(canAttachMediaAsset("verified", 0)).toBe(true);
    expect(canAttachMediaAsset("attached", 0)).toBe(false);
    expect(canDeleteMediaAsset("attached", 1)).toBe(false);
    expect(canDeleteMediaAsset("deleting", 0)).toBe(false);
    expect(canDeleteMediaAsset("verified", 0)).toBe(true);
  });

  it("fails closed when Cloudinary configuration is missing", () => {
    expect(
      hasCloudinaryConfig({
        cloudName: "name",
        apiKey: "key",
        uploadFolder: "richtime/dev",
      }),
    ).toBe(false);
  });

  it("rejects replay and expired or mismatched tickets", () => {
    expect(
      canFinalizeMediaTicket(
        "verifying",
        expected.publicId,
        expected.publicId,
        20_000,
        10_000,
      ),
    ).toBe("MEDIA_TICKET_CONSUMED");
    expect(
      canFinalizeMediaTicket(
        "pending",
        expected.publicId,
        "other",
        20_000,
        10_000,
      ),
    ).toBe("MEDIA_PUBLIC_ID_MISMATCH");
    expect(
      canFinalizeMediaTicket(
        "pending",
        expected.publicId,
        expected.publicId,
        20_000,
        20_001,
      ),
    ).toBe("MEDIA_TICKET_EXPIRED");
  });

  it("allows only owned exact public-ID reconciliation for failed provider lookups", () => {
    expect(
      canReconcileExpiredProviderAsset(
        "failed",
        "MEDIA_PROVIDER_NOT_FOUND",
        true,
        true,
      ),
    ).toBe(true);
    expect(
      canReconcileExpiredProviderAsset(
        "failed",
        "MEDIA_PROVIDER_NOT_FOUND",
        false,
        true,
      ),
    ).toBe(false);
    expect(
      canReconcileExpiredProviderAsset(
        "failed",
        "MEDIA_PROVIDER_NOT_FOUND",
        true,
        false,
      ),
    ).toBe(false);
  });

  it("allows only exact owned verified provider assets to be rechecked", () => {
    expect(
      canRecheckVerifiedProviderAsset(
        "verified",
        true,
        true,
        true,
        true,
        true,
        true,
      ),
    ).toBe(true);
    expect(
      canRecheckVerifiedProviderAsset(
        "verified",
        false,
        true,
        true,
        true,
        true,
        true,
      ),
    ).toBe(false);
  });
});
