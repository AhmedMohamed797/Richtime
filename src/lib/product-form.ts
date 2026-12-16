import { z } from "zod";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { normalizeProduct, slugBase, trimmed } from "../../convex/validation";

export type AdminProduct = NonNullable<
  FunctionReturnType<typeof api.products.getAdmin>
>;
export type AdminCategories = FunctionReturnType<
  typeof api.categories.listAdmin
>;

function digits(value: string) {
  return value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
    .replace("٫", ".");
}

// Convert decimal text to integer digits before using Number, including at MAX_SAFE_INTEGER.
const amount = z
  .string()
  .transform(digits)
  .pipe(z.string().regex(/^\d+(?:\.\d{1,2})?$/))
  .transform((value) => {
    const [whole, fraction = ""] = value.split(".");
    return Number(whole + fraction.padEnd(2, "0"));
  })
  .pipe(z.int().nonnegative());
const quantity = z
  .string()
  .transform(digits)
  .pipe(z.string().regex(/^\d+$/))
  .transform(Number)
  .pipe(z.int().nonnegative());

export function toPiastres(text: string) {
  return amount.safeParse(text).data;
}

export function toQuantity(text: string) {
  return quantity.safeParse(text).data;
}

export function priceText(price?: number) {
  if (price === undefined) return "";
  const digits = String(price).padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}

export function initialFields(product?: AdminProduct) {
  const data = product?.data;
  return {
    name: data?.name ?? "",
    categoryId: String(data?.categoryId ?? ""),
    slug: product?.slug ?? "",
    description: data?.description ?? "",
    price: priceText(data?.price),
    oldPrice: priceText(data?.oldPrice),
    stock: String(data?.stock ?? 0),
    colors: data?.colors.join("\n") ?? "",
    amazonUrl: data?.amazonUrl ?? "",
    jumiaUrl: data?.jumiaUrl ?? "",
    isOffer: data?.isOffer ?? false,
  };
}

export type Fields = ReturnType<typeof initialFields>;
export type FormIssue = { field: keyof Fields | "root"; message: string };

const messages = {
  name: "اكتب اسمًا من حرفين إلى 150 حرفًا.",
  categoryId: "اختر قسمًا متاحًا للمنتج.",
  slug: "اكتب رابطًا مختصرًا صالحًا بحد أقصى 120 حرفًا.",
  description: "الحد الأقصى للوصف 5000 حرف.",
  price: "أدخل سعرًا بالجنيه غير سالب وبحد أقصى منزلتين عشريتين.",
  oldPrice: "أدخل سعرًا سابقًا صحيحًا أكبر من السعر الحالي.",
  stock: "أدخل عددًا صحيحًا غير سالب.",
  colors: "أدخل حتى 20 لونًا، بحد أقصى 40 حرفًا لكل لون.",
  amazonUrl: "استخدم رابط HTTPS من amazon.eg.",
  jumiaUrl: "استخدم رابط HTTPS من jumia.com.eg.",
};

class FieldError extends Error {
  readonly field: keyof typeof messages;
  constructor(field: keyof typeof messages, message = messages[field]) {
    super(message);
    this.field = field;
  }
}

export function formIssue(error: unknown): FormIssue {
  if (error instanceof FieldError)
    return { field: error.field, message: error.message };
  const result = z
    .object({
      data: z.object({ code: z.string(), field: z.string().optional() }),
    })
    .safeParse(error);
  const { code, field } = result.data?.data ?? {};
  if (code === "SLUG_TAKEN")
    return { field: "slug", message: "الرابط مستخدم بالفعل. اختر رابطًا آخر." };
  if (code === "NOT_FOUND" && field === "productSummary")
    return {
      field: "root",
      message: "ملخص المنتج غير موجود. راجع اتساق الكتالوج قبل النشر.",
    };
  if (
    code === "UNAUTHORIZED_ADMIN" ||
    code === "UNAUTHENTICATED" ||
    code === "ADMIN_NOT_CONFIGURED"
  )
    return {
      field: "root",
      message: "تعذّر تأكيد صلاحية الإدارة. تحقّق من تسجيل الدخول.",
    };
  if (code?.startsWith("MEDIA_") || code === "PRODUCT_HAS_MEDIA")
    return {
      field: "root",
      message:
        "تعذّر ربط الصور. راجع الصور المحفوظة وأعد رفع أي صورة مؤقتة انتهت صلاحيتها.",
    };
  if (code === "STALE_PRODUCT")
    return {
      field: "root",
      message: "تغيّر المنتج منذ فتح النموذج. راجع أحدث نسخة قبل الحفظ.",
    };
  if (code === "CATEGORY_NOT_VISIBLE" || field === "category")
    return { field: "categoryId", message: messages.categoryId };
  if (code === "INCOMPLETE_PRODUCT")
    return {
      field: "root",
      message: "المنتج النشط يحتاج إلى وصف وصورة رئيسية.",
    };
  if (code === "INVALID_SLUG") return { field: "slug", message: messages.slug };
  if (field && Object.hasOwn(messages, field)) {
    const key = field as keyof typeof messages;
    return { field: key, message: messages[key] };
  }
  return {
    field: "root",
    message: "تعذّر تنفيذ العملية. راجع البيانات والصلاحيات وحاول مرة أخرى.",
  };
}

export function productArgs(
  values: Fields,
  categories: AdminCategories,
  active: boolean,
) {
  const category = categories.find(
    (c) => c.id === values.categoryId && c.slug !== "offers",
  );
  if (
    !category ||
    (active && (!category.isActive || category.syncCursor !== undefined))
  )
    throw new FieldError("categoryId");
  const price = toPiastres(values.price);
  if (price === undefined) throw new FieldError("price");
  const oldPrice = values.oldPrice.trim()
    ? toPiastres(values.oldPrice)
    : undefined;
  if (values.oldPrice.trim() && oldPrice === undefined)
    throw new FieldError("oldPrice");
  const stock = quantity.safeParse(values.stock).data;
  if (stock === undefined) throw new FieldError("stock");
  if (active && !values.description.trim())
    throw new FieldError("description", "أضف وصفًا للمنتج النشط.");
  const clean = normalizeProduct({
    ...values,
    categoryId: category.id,
    price,
    oldPrice,
    stock,
    colors: values.colors
      .split(/\r?\n/)
      .map((color) => color.trim())
      .filter(Boolean),
    isActive: false,
    images: [],
  });
  const slug = values.slug.trim();
  if (slug) trimmed(slug, "slug", 1, 120);
  slugBase(slug || clean.name);
  return {
    slug: slug || undefined,
    data: {
      name: clean.name,
      categoryId: clean.categoryId,
      description: clean.description,
      price,
      oldPrice,
      stock,
      colors: clean.colors,
      isOffer: clean.isOffer,
      amazonUrl: clean.amazonUrl,
      jumiaUrl: clean.jumiaUrl,
    },
  };
}
