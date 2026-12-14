import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ProductImage } from "../../src/components/media/product-image";
import { isValidatedCloudinaryDeliveryUrl } from "../../src/lib/cloudinary-delivery";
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

  describe("Cloudinary delivery URLs", () => {
    const valid =
      "https://res.cloudinary.com/richtime-test/image/upload/v123456789/richtime/dev/product.webp";

    it("accepts only bounded HTTPS original delivery URLs", () => {
      expect(isValidatedCloudinaryDeliveryUrl(valid, "richtime-test")).toBe(
        true,
      );
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "http://res.cloudinary.com/richtime-test/image/upload/v1/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://example.com/richtime-test/image/upload/v1/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com/richtime-test/image/upload/w_320/v1/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com/richtime-test/image/upload/v1/w_320/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com/wrong-cloud/image/upload/v1/richtime/dev/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com:8443/richtime-test/image/upload/v1/richtime/dev/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com/richtime-test/image/private/v1/richtime/dev/product.webp",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          "https://res.cloudinary.com/richtime-test/image/upload/v1/richtime/dev/product.txt",
          "richtime-test",
        ),
      ).toBe(false);
      expect(
        isValidatedCloudinaryDeliveryUrl(
          `${valid}?download=1`,
          "richtime-test",
        ),
      ).toBe(false);
    });
  });

  describe("ProductImage", () => {
    const valid =
      "https://res.cloudinary.com/richtime-test/image/upload/v123456789/richtime/dev/product.webp";

    it("renders stable dimensions, lazy loading and Arabic alt text", () => {
      const markup = renderToStaticMarkup(
        createElement(ProductImage, {
          src: valid,
          alt: "عبوة عطر زجاجية",
          width: 800,
          height: 600,
          cloudName: "richtime-test",
        }),
      );
      expect(markup).toContain('alt="عبوة عطر زجاجية"');
      expect(markup).toContain('loading="lazy"');
      expect(markup).toContain('decoding="async"');
      expect(markup).toContain('width="800"');
      expect(markup).toContain('height="600"');
      expect(markup).toContain("aspect-ratio:800/600");
    });

    it("uses eager loading only for priority images", () => {
      const markup = renderToStaticMarkup(
        createElement(ProductImage, {
          src: valid,
          alt: "صورة رئيسية",
          width: 1600,
          height: 900,
          priority: true,
          cloudName: "richtime-test",
        }),
      );
      expect(markup).toContain('loading="eager"');
      expect(markup).toContain('fetchPriority="high"');
    });

    it("renders a safe theme-compatible fallback for missing or invalid URLs", () => {
      const missing = renderToStaticMarkup(
        createElement(ProductImage, {
          src: null,
          alt: "",
          width: 400,
          height: 400,
          fallbackLabel: "لا توجد صورة للمنتج",
        }),
      );
      expect(missing).toContain('aria-label="لا توجد صورة للمنتج"');
      expect(missing).toContain("bg-muted");

      const invalid = renderToStaticMarkup(
        createElement(ProductImage, {
          src: "https://example.com/product.png",
          alt: "",
          width: 400,
          height: 400,
        }),
      );
      expect(invalid).toContain('aria-label="الصورة غير متاحة"');
    });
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

  it("signs the exact public_id suffix sent in browser FormData", () => {
    const timestamp = 1_700_000_000;
    const browserPublicId = cloudinaryUploadPublicId(
      expected.folder,
      expected.publicId,
    );
    const canonical =
      `allowed_formats=jpg,png,webp,jpeg&folder=${expected.folder}` +
      `&overwrite=false&public_id=${browserPublicId}&timestamp=${timestamp}`;

    expect(
      signCloudinaryUpload(
        "secret",
        timestamp,
        expected.folder,
        expected.publicId,
      ),
    ).toBe(sha1Hex(`${canonical}secret`));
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
