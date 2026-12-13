import { ConvexError, type Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { image } from "./fields";

export type DomainErrorCode =
  | "CATEGORY_REFERENCED"
  | "CATEGORY_NOT_VISIBLE"
  | "COLOR_LIMIT"
  | "DUPLICATE_IMAGE"
  | "DUPLICATE_SETTINGS"
  | "IMAGE_LIMIT"
  | "INCOMPLETE_PRODUCT"
  | "INVALID_EMAIL"
  | "INVALID_INTEGER"
  | "INVALID_NAME"
  | "INVALID_ORDER"
  | "INVALID_PHONE"
  | "INVALID_SLUG"
  | "INVALID_URL"
  | "LINK_LIMIT"
  | "NOT_FOUND"
  | "OLD_PRICE"
  | "PRIMARY_IMAGE"
  | "PRODUCT_HAS_MEDIA"
  | "RESERVED_SLUG"
  | "SLUG_TAKEN"
  | "STALE_SETTINGS"
  | "TEXT_LENGTH";

export function fail(code: DomainErrorCode, field: string): never {
  throw new ConvexError({ code, field });
}
export function trimmed(
  value: string,
  field: string,
  min: number,
  max: number,
) {
  const s = value.trim();
  const length = Array.from(s).length;
  if (length < min || length > max) fail("TEXT_LENGTH", field);
  return s;
}
export function normalizeName(value: string) {
  return value
    .normalize("NFC")
    .replace(/[\u064B-\u0652\u0670\u0640]/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}
export function slugBase(value: string) {
  const slug = normalizeName(value)
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  if (!slug) fail("INVALID_SLUG", "slug");
  return Array.from(slug).slice(0, 120).join("").replace(/-$/, "");
}
export function integer(value: number, field: string, min = 0) {
  if (!Number.isSafeInteger(value) || value < min)
    fail("INVALID_INTEGER", field);
  return value;
}
function https(value: string, field: string, hosts?: string[]) {
  const s = trimmed(value, field, 1, 2048);
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return fail("INVALID_URL", field);
  }
  if (
    url.protocol !== "https:" ||
    !/^https:\/\//i.test(s) ||
    url.username ||
    url.password ||
    url.port ||
    /[\\\s\p{Cc}]/u.test(s) ||
    (hosts && !hosts.includes(url.hostname))
  )
    fail("INVALID_URL", field);
  return s;
}
export function marketplace(
  value: string | undefined,
  kind: "amazon" | "jumia",
) {
  const host = kind === "amazon" ? "amazon.eg" : "jumia.com.eg";
  return value?.trim()
    ? https(value, kind + "Url", [host, "www." + host])
    : undefined;
}
export function validateImage(i: Infer<typeof image>) {
  const publicId = trimmed(i.publicId, "publicId", 1, 255);
  const secureUrl = https(i.secureUrl, "secureUrl");
  integer(i.width, "width", 1);
  integer(i.height, "height", 1);
  integer(i.sortOrder, "sortOrder");
  return {
    ...i,
    publicId,
    secureUrl,
    thumbnailUrl:
      i.thumbnailUrl === undefined
        ? undefined
        : https(i.thumbnailUrl, "thumbnailUrl"),
    alt: i.alt === undefined ? undefined : trimmed(i.alt, "alt", 0, 300),
  };
}
type ProductInput = Pick<
  Doc<"products">,
  | "name"
  | "description"
  | "price"
  | "oldPrice"
  | "stock"
  | "colors"
  | "images"
  | "amazonUrl"
  | "jumiaUrl"
  | "isActive"
  | "isOffer"
  | "categoryId"
>;
export function normalizeProduct(p: ProductInput) {
  const name = trimmed(p.name, "name", 2, 150),
    normalizedName = normalizeName(name);
  if (!normalizedName) fail("INVALID_NAME", "name");
  const description = trimmed(p.description, "description", 0, 5000);
  integer(p.price, "price");
  integer(p.stock, "stock");
  if (p.oldPrice !== undefined) {
    integer(p.oldPrice, "oldPrice");
    if (p.oldPrice <= p.price) fail("OLD_PRICE", "oldPrice");
  }
  if (p.colors.length > 20) fail("COLOR_LIMIT", "colors");
  const colors = [
    ...new Map(
      p.colors.map((c) => {
        const s = trimmed(c, "colors", 1, 40);
        return [s.toLowerCase(), s] as const;
      }),
    ).values(),
  ];
  if (p.images.length > 6) fail("IMAGE_LIMIT", "images");
  const images = p.images
    .map(validateImage)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  for (const field of ["publicId", "secureUrl"] as const)
    if (new Set(images.map((i) => i[field])).size !== images.length)
      fail("DUPLICATE_IMAGE", "images");
  const primaries = images.filter((i) => i.isPrimary).length;
  if (primaries > 1) fail("PRIMARY_IMAGE", "images");
  return {
    ...p,
    name,
    normalizedName,
    description,
    colors,
    images,
    amazonUrl: marketplace(p.amazonUrl, "amazon"),
    jumiaUrl: marketplace(p.jumiaUrl, "jumia"),
  };
}
export function ready(p: ProductInput) {
  return (
    p.isActive &&
    !!p.description.trim() &&
    p.images.filter((i) => i.isPrimary).length === 1
  );
}
export function validForPublication(p: Doc<"products">) {
  try {
    const clean = normalizeProduct(p);
    return (
      ready(clean) &&
      clean.normalizedName === p.normalizedName &&
      slugBase(p.slug) === p.slug
    );
  } catch (error) {
    if (error instanceof ConvexError) return false;
    throw error;
  }
}
export function optionalText(
  value: string | undefined,
  field: string,
  max: number,
) {
  return value?.trim() ? trimmed(value, field, 1, max) : undefined;
}
export function phone(value: string | undefined, field: string) {
  const s = optionalText(value, field, 32);
  if (s && !/^\+?[\d ()-]+$/.test(s)) fail("INVALID_PHONE", field);
  if (s && !/^\d{7,15}$/.test(s.replace(/[^0-9]/g, "")))
    fail("INVALID_PHONE", field);
  return s;
}

export function settingsEmail(value: string | undefined) {
  const s = optionalText(value, "email", 254);
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
    fail("INVALID_EMAIL", "email");
  return s;
}

export function normalizeSocialLink(link: { label: string; url: string }) {
  return {
    label: trimmed(link.label, "label", 1, 80),
    url: socialUrl(link.url),
  };
}
export function socialUrl(value: string) {
  return https(value, "socialLinks");
}
