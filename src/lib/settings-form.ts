import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import {
  normalizeSocialLink,
  optionalText,
  phone,
  settingsEmail,
} from "../../convex/validation";

export type AdminSettings = NonNullable<
  FunctionReturnType<typeof api.settings.getAdmin>
>;

export type SocialDraft = { label: string; url: string };
export type SettingsFields = {
  bannerTitle: string;
  bannerAlt: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  socialLinks: SocialDraft[];
};

export function initialFields(settings?: AdminSettings | null): SettingsFields {
  return {
    bannerTitle: settings?.bannerTitle ?? "",
    bannerAlt: settings?.bannerImage?.alt ?? "",
    phone: settings?.phone ?? "",
    whatsappNumber: settings?.whatsappNumber ?? "",
    email: settings?.email ?? "",
    socialLinks: settings?.socialLinks?.map((link) => ({ ...link })) ?? [],
  };
}

export class SettingsIssue extends Error {
  readonly field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

// Runs the exact server validators client-side so invalid input never sends.
export function settingsData(fields: SettingsFields) {
  if (fields.socialLinks.length > 20)
    throw new SettingsIssue("يمكن إضافة ٢٠ رابطًا اجتماعيًا كحد أقصى.");
  return {
    bannerTitle: optionalText(fields.bannerTitle, "bannerTitle", 150),
    phone: phone(fields.phone, "phone"),
    whatsappNumber: phone(fields.whatsappNumber, "whatsappNumber"),
    email: settingsEmail(fields.email),
    socialLinks: fields.socialLinks.map((link) =>
      normalizeSocialLink({ label: link.label, url: link.url }),
    ),
  };
}

export function settingsIssue(error: unknown): string {
  if (error instanceof SettingsIssue) return error.message;
  const parsed =
    typeof error === "object" && error !== null && "data" in error
      ? (error as { data?: { code?: string; field?: string } }).data
      : undefined;
  const code = parsed?.code;
  if (code === "STALE_SETTINGS")
    return "تغيّرت الإعدادات من جهة أخرى. أعد تحميل أحدث نسخة قبل الحفظ.";
  if (code === "DUPLICATE_SETTINGS")
    return "يوجد صف إعدادات مكرر في قاعدة البيانات ويحتاج إلى مراجعة.";
  if (code === "INVALID_EMAIL") return "أدخل بريدًا إلكترونيًا صالحًا.";
  if (code === "INVALID_PHONE")
    return parsed?.field === "whatsappNumber"
      ? "أدخل رقم واتساب صالحًا من ٧ إلى ١٥ رقمًا."
      : "أدخل رقم هاتف صالحًا من ٧ إلى ١٥ رقمًا.";
  if (code === "INVALID_URL")
    return "استخدم رابط HTTPS صالحًا للروابط الاجتماعية.";
  if (code === "TEXT_LENGTH")
    return parsed?.field === "bannerTitle"
      ? "عنوان البنر بحد أقصى ١٥٠ حرفًا."
      : parsed?.field === "label"
        ? "اسم الرابط الاجتماعي من حرف إلى ٨٠ حرفًا."
        : "قيمة تجاوزت الحد المسموح.";
  if (code === "LINK_LIMIT") return "يمكن إضافة ٢٠ رابطًا اجتماعيًا كحد أقصى.";
  if (
    code === "UNAUTHORIZED_ADMIN" ||
    code === "UNAUTHENTICATED" ||
    code === "ADMIN_NOT_CONFIGURED"
  )
    return "تعذّر تأكيد صلاحية الإدارة. تحقّق من تسجيل الدخول.";
  if (code?.startsWith("MEDIA_") || code === "PRODUCT_HAS_MEDIA")
    return "تعذّر التحقق من صورة البنر. أعد رفع الصورة قبل الحفظ.";
  return "تعذّر حفظ الإعدادات. راجع البيانات وحاول مرة أخرى.";
}
