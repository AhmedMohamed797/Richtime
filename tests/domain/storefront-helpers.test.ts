import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";

import {
  formatDocumentDescription,
  formatDocumentTitle,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
} from "../../src/lib/document-meta";
import {
  classifyPaginationView,
  isInvalidCursorError,
  STOREFRONT_PAGE_SIZE,
} from "../../src/lib/pagination";
import {
  buildProductInquiryText,
  buildTelHref,
  buildWhatsappUrl,
  normalizeWhatsappNumber,
} from "../../src/lib/whatsapp";

describe("whatsapp and phone helpers", () => {
  it("normalizes Egyptian and international WhatsApp numbers safely", () => {
    expect(normalizeWhatsappNumber("01012345678")).toBe("201012345678");
    expect(normalizeWhatsappNumber("+20 101-234-5678")).toBe("201012345678");
    expect(normalizeWhatsappNumber("00201012345678")).toBe("201012345678");
    expect(normalizeWhatsappNumber("201012345678")).toBe("201012345678");

    for (const invalid of [
      undefined,
      null,
      "",
      "   ",
      "123",
      "abc01012345678",
      "01012345678901234",
    ]) {
      expect(normalizeWhatsappNumber(invalid)).toBeNull();
    }
  });

  it("builds encoded WhatsApp inquiry URLs and tel hrefs", () => {
    const url = buildWhatsappUrl(
      "01012345678",
      buildProductInquiryText(
        "عطر ليلي فاخر",
        "https://richtime.eg/products/oud",
      ),
    );
    expect(url).toMatch(/^https:\/\/wa\.me\/201012345678\?text=/);
    const parsed = new URL(url!);
    expect(parsed.searchParams.get("text")).toContain("عطر ليلي فاخر");
    expect(parsed.searchParams.get("text")).toContain(
      "https://richtime.eg/products/oud",
    );

    expect(buildWhatsappUrl("invalid")).toBeNull();
    expect(buildTelHref("+20 101 234 5678")).toBe("tel:+201012345678");
    expect(buildTelHref("02 2345 6789")).toBe("tel:0223456789");
    expect(buildTelHref("bad")).toBeNull();
  });
});

describe("document metadata helpers", () => {
  it("formats titles and descriptions with defaults", () => {
    expect(formatDocumentTitle()).toBe(DEFAULT_SITE_TITLE);
    expect(formatDocumentTitle("   ")).toBe(DEFAULT_SITE_TITLE);
    expect(formatDocumentTitle("العروض")).toBe("العروض | Richtime");
    expect(formatDocumentTitle("كتالوج Richtime")).toBe("كتالوج Richtime");
    expect(formatDocumentDescription()).toBe(DEFAULT_SITE_DESCRIPTION);
    expect(formatDocumentDescription("قسم البرفانات")).toBe("قسم البرفانات");
  });
});

describe("pagination helpers", () => {
  it("keeps the approved 20-item page size and detects invalid cursor errors", () => {
    expect(STOREFRONT_PAGE_SIZE).toBe(20);
    expect(
      isInvalidCursorError(
        new ConvexError({
          code: "INVALID_CURSOR",
          message: "Restart pagination with a null cursor",
        }),
      ),
    ).toBe(true);
    expect(
      isInvalidCursorError({
        data: { isConvexSystemError: true, paginationError: "InvalidCursor" },
      }),
    ).toBe(true);
    expect(isInvalidCursorError(new Error("InvalidCursor"))).toBe(true);
    expect(isInvalidCursorError(new Error("Network failed"))).toBe(false);
    expect(isInvalidCursorError(null)).toBe(false);
  });

  it("classifies unavailable, error, initial loading, empty, empty-batch, and items states", () => {
    expect(
      classifyPaginationView({
        backendAvailable: false,
        hasError: false,
        status: "LoadingFirstPage",
        resultsCount: 0,
      }),
    ).toBe("unavailable");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: true,
        status: "CanLoadMore",
        resultsCount: 5,
      }),
    ).toBe("error");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: false,
        status: "LoadingFirstPage",
        resultsCount: 0,
      }),
    ).toBe("loading-initial");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: false,
        status: "Exhausted",
        resultsCount: 0,
      }),
    ).toBe("empty");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: false,
        status: "CanLoadMore",
        resultsCount: 0,
      }),
    ).toBe("empty-batch");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: false,
        status: "LoadingMore",
        resultsCount: 0,
      }),
    ).toBe("empty-batch");
    expect(
      classifyPaginationView({
        backendAvailable: true,
        hasError: false,
        status: "CanLoadMore",
        resultsCount: 1,
      }),
    ).toBe("items");
  });
});
