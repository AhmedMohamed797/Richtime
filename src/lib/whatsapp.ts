const PHONE_PATTERN = /^\+?[\d ()-]+$/;
const EGYPT_LOCAL_MOBILE = /^01[0125]\d{8}$/;

export function normalizeWhatsappNumber(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed || !PHONE_PATTERN.test(trimmed)) return null;

  let digits = trimmed.replace(/[^0-9]/g, "");
  if (!/^\d{7,15}$/.test(digits)) return null;

  if (trimmed.startsWith("00") && digits.length >= 9) {
    digits = digits.slice(2);
  } else if (EGYPT_LOCAL_MOBILE.test(digits)) {
    digits = `2${digits}`;
  }

  return /^\d{7,15}$/.test(digits) ? digits : null;
}

export function buildProductInquiryText(
  productName: string,
  productUrl?: string,
): string {
  const name = productName.trim();
  const base = name
    ? `السلام عليكم، أستفسر عن المنتج: ${name}`
    : "السلام عليكم، أستفسر عن أحد المنتجات.";
  const link = productUrl?.trim();
  return link ? `${base}\n${link}` : base;
}

export function buildWhatsappUrl(
  phoneNumber: string | null | undefined,
  message?: string,
): string | null {
  const digits = normalizeWhatsappNumber(phoneNumber);
  if (!digits) return null;
  const url = new URL(`https://wa.me/${digits}`);
  const text = message?.trim();
  if (text) url.searchParams.set("text", text);
  return url.toString();
}

export function buildTelHref(
  phoneNumber: string | null | undefined,
): string | null {
  const trimmed = phoneNumber?.trim();
  if (!trimmed || !PHONE_PATTERN.test(trimmed)) return null;
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!/^\d{7,15}$/.test(digits)) return null;
  const prefix = trimmed.startsWith("+") ? "+" : "";
  return `tel:${prefix}${digits}`;
}
