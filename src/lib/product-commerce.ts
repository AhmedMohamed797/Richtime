import {
  priceText,
  toPiastres,
  toQuantity,
  type AdminProduct,
} from "@/lib/product-form";

export type CommerceDraft = {
  price: string;
  oldPrice: string;
  stock: string;
  isOffer: boolean;
  amazonUrl: string;
  jumiaUrl: string;
};

export type CommerceField = keyof CommerceDraft;
export type CommerceArgs = {
  price: number;
  oldPrice: number | null;
  stock: number;
  isOffer: boolean;
  amazonUrl: string | null;
  jumiaUrl: string | null;
};

export class CommerceIssue extends Error {
  readonly field: CommerceField;
  constructor(field: CommerceField, message: string) {
    super(message);
    this.field = field;
  }
}

export function draftFrom(product: AdminProduct): CommerceDraft {
  return {
    price: priceText(product.data.price),
    oldPrice: priceText(product.data.oldPrice),
    stock: String(product.data.stock),
    isOffer: product.data.isOffer,
    amazonUrl: product.data.amazonUrl ?? "",
    jumiaUrl: product.data.jumiaUrl ?? "",
  };
}

// The single discount rule: only a valid previous price produces a percentage.
export function discountPercent(price: number, oldPrice?: number) {
  if (oldPrice === undefined || oldPrice <= price) return undefined;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function commerceArgs(draft: CommerceDraft): CommerceArgs {
  const price = toPiastres(draft.price);
  if (price === undefined)
    throw new CommerceIssue(
      "price",
      "أدخل سعرًا بالجنيه بحد أقصى منزلتين عشريتين.",
    );
  const stock = toQuantity(draft.stock);
  if (stock === undefined)
    throw new CommerceIssue("stock", "أدخل عددًا صحيحًا غير سالب للمخزون.");
  const oldPrice = draft.oldPrice.trim()
    ? toPiastres(draft.oldPrice)
    : null;
  if (draft.oldPrice.trim() && oldPrice === undefined)
    throw new CommerceIssue(
      "oldPrice",
      "أدخل سعرًا سابقًا صحيحًا بحد أقصى منزلتين عشريتين.",
    );
  return {
    price,
    oldPrice: oldPrice ?? null,
    stock,
    isOffer: draft.isOffer,
    amazonUrl: draft.amazonUrl.trim() || null,
    jumiaUrl: draft.jumiaUrl.trim() || null,
  };
}

export function commerceIssue(error: unknown): string {
  if (error instanceof CommerceIssue) return error.message;
  const parsed =
    typeof error === "object" && error !== null && "data" in error
      ? (error as { data?: { code?: string; field?: string } }).data
      : undefined;
  const code = parsed?.code;
  if (code === "STALE_PRODUCT")
    return "تغيّر المنتج من جهة أخرى. راجع أحدث نسخة ثم أعد المحاولة.";
  if (code === "OLD_PRICE")
    return "السعر السابق يجب أن يكون أكبر من السعر الحالي.";
  if (
    code === "UNAUTHORIZED_ADMIN" ||
    code === "UNAUTHENTICATED" ||
    code === "ADMIN_NOT_CONFIGURED"
  )
    return "تعذّر تأكيد صلاحية الإدارة. تحقّق من تسجيل الدخول.";
  if (code === "INVALID_URL")
    return "استخدم رابط HTTPS صالحًا من أمازون مصر أو جوميا مصر.";
  if (code === "INVALID_INTEGER")
    return parsed?.field === "stock"
      ? "أدخل عددًا صحيحًا غير سالب للمخزون."
      : "أدخل السعر كعدد صحيح غير سالب من القروش.";
  if (code === "PRODUCT_HAS_MEDIA")
    return "تعذّر التحقق من صورة المنتج. راجع المحرر الكامل قبل الحفظ.";
  if (code === "CATEGORY_NOT_VISIBLE")
    return "قسم المنتج غير متاح الآن. راجع المحرر الكامل.";
  if (code === "NOT_FOUND") return "لم يعد المنتج موجودًا.";
  return "تعذّر حفظ التعديل السريع. راجع البيانات وحاول مرة أخرى.";
}
