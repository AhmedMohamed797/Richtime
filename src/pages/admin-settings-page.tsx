import { useEffect, useRef, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router";
import { useAction, useMutation, useQuery } from "convex/react";
import { ImagePlus, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { directUpload, prepareImage } from "@/lib/image-upload";
import { formatPercent } from "@/lib/numbers";
import {
  initialFields,
  settingsData,
  settingsIssue,
  type SettingsFields,
} from "@/lib/settings-form";

type BannerMode =
  | { kind: "keep" }
  | { kind: "clear" }
  | { kind: "new"; assetId: Id<"mediaAssets">; preview: string };

const empty: SettingsFields = {
  bannerTitle: "",
  bannerAlt: "",
  phone: "",
  whatsappNumber: "",
  email: "",
  socialLinks: [],
};

export function AdminSettingsPage() {
  const settings = useQuery(api.settings.getAdmin, {});
  const save = useMutation(api.settings.saveAdmin);
  const authorize = useMutation(api.media.authorizeUpload);
  const reserve = useMutation(api.media.reserveAttachment);
  const release = useMutation(api.media.releaseAttachment);
  const finalize = useAction(api.mediaNode.finalizeUpload);

  const [fields, setFields] = useState<SettingsFields>(empty);
  const [snapshot, setSnapshot] = useState("");
  const [banner, setBanner] = useState<BannerMode>({ kind: "keep" });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const chosenBannerFile = useRef<{
    name: string;
    size: number;
    type: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
    stale?: boolean;
  } | null>(null);

  const initialized = useRef(false);
  const unsavedAsset = useRef<Id<"mediaAssets"> | null>(null);
  const releaseRef = useRef(release);
  useEffect(() => {
    releaseRef.current = release;
  }, [release]);

  useEffect(() => {
    if (settings !== undefined && !initialized.current) {
      initialized.current = true;
      const next = initialFields(settings);
      setFields(next);
      setSnapshot(JSON.stringify(next));
    }
  }, [settings]);

  // Release a reserved-but-unsaved banner if the editor is abandoned.
  useEffect(
    () => () => {
      if (unsavedAsset.current)
        void releaseRef
          .current({ assetId: unsavedAsset.current })
          .catch(() => undefined);
    },
    [],
  );

  const dirty =
    (snapshot !== "" && JSON.stringify(fields) !== snapshot) ||
    banner.kind !== "keep";
  const confirmLeave = () =>
    !dirty || window.confirm("ستفقد التغييرات غير المحفوظة. هل تريد المتابعة؟");
  useBlocker(() => !confirmLeave());
  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  function set<K extends keyof SettingsFields>(
    key: K,
    value: SettingsFields[K],
  ) {
    setFields((current) => ({ ...current, [key]: value }));
    setFeedback(null);
  }

  function setLink(index: number, key: "label" | "url", value: string) {
    setFields((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((link, i) =>
        i === index ? { ...link, [key]: value } : link,
      ),
    }));
    setFeedback(null);
  }

  async function chooseBanner(file: File | undefined) {
    if (!file || uploading) return;
    const fileKey = { name: file.name, size: file.size, type: file.type };
    if (
      chosenBannerFile.current &&
      chosenBannerFile.current.name === fileKey.name &&
      chosenBannerFile.current.size === fileKey.size &&
      chosenBannerFile.current.type === fileKey.type
    )
      return;
    chosenBannerFile.current = fileKey;
    setUploading(true);
    setFeedback(null);
    setProgress(0);
    let ticketId: Id<"mediaAssets"> | undefined;
    let reserved: Id<"mediaAssets"> | null = null;
    try {
      const prepared = await prepareImage(file);
      const ticket = await authorize({
        assetType: "banner",
        purpose: "upload",
      });
      ticketId = ticket.ticketId;
      await directUpload(ticket, prepared, {
        onProgress: setProgress,
      });
      const verified = await finalize({
        ticketId,
        publicId: ticket.publicId,
      });
      if (verified.status !== "verified" || verified.assetId !== ticketId)
        throw Error("unverified banner");
      await reserve({
        assetId: ticketId,
        referenceType: "settings",
        referenceId: "site",
      });
      reserved = ticketId;
      if (unsavedAsset.current)
        await releaseRef
          .current({ assetId: unsavedAsset.current })
          .catch(() => undefined);
      unsavedAsset.current = reserved;
      setBanner({
        kind: "new",
        assetId: reserved,
        preview: URL.createObjectURL(prepared.file),
      });
    } catch (error) {
      if (reserved)
        await releaseRef.current({ assetId: reserved }).catch(() => undefined);
      setFeedback({
        kind: "error",
        text:
          error instanceof Error && error.message
            ? "تعذّر رفع صورة البنر أو التحقق منها. تحقق من الصورة وحاول مجددًا."
            : settingsIssue(error),
      });
    } finally {
      setUploading(false);
    }
  }

  function removeBanner() {
    if (banner.kind === "new") {
      if (unsavedAsset.current)
        void releaseRef
          .current({ assetId: unsavedAsset.current })
          .catch(() => undefined);
      unsavedAsset.current = null;
      setBanner({ kind: "keep" });
    } else {
      setBanner({ kind: "clear" });
    }
    setFeedback(null);
  }

  function resetFromServer() {
    if (unsavedAsset.current)
      void releaseRef
        .current({ assetId: unsavedAsset.current })
        .catch(() => undefined);
    unsavedAsset.current = null;
    const next = initialFields(settings ?? null);
    setFields(next);
    setSnapshot(JSON.stringify(next));
    setBanner({ kind: "keep" });
    setFeedback(null);
  }

  async function submit() {
    if (saving || uploading || !initialized.current) return;
    setSaving(true);
    setFeedback(null);
    const previousAssetId = settings?.bannerAssetId;
    try {
      const data = settingsData(fields);
      const bannerImage =
        banner.kind === "keep" && settings?.bannerImage
          ? {
              ...settings.bannerImage,
              alt: fields.bannerAlt.trim() || undefined,
            }
          : undefined;
      await save({
        data: { ...data, bannerImage },
        expectedUpdatedAt: settings?.updatedAt ?? null,
        bannerAssetId:
          banner.kind === "new"
            ? banner.assetId
            : banner.kind === "clear"
              ? null
              : undefined,
        bannerAlt: banner.kind === "new" ? fields.bannerAlt : undefined,
      });
      // Release the replaced asset only after a successful replacement or
      // explicit removal; ordinary saves keep the retained banner protected.
      const replacedAsset =
        previousAssetId &&
        (banner.kind === "clear" ||
          (banner.kind === "new" && previousAssetId !== banner.assetId));
      if (replacedAsset)
        await releaseRef
          .current({ assetId: previousAssetId })
          .catch(() => undefined);
      unsavedAsset.current = null;
      setSnapshot(JSON.stringify(fields));
      setBanner({ kind: "keep" });
      setFeedback({ kind: "success", text: "تم حفظ الإعدادات." });
    } catch (error) {
      const text = settingsIssue(error);
      setFeedback({
        kind: "error",
        text,
        stale: text.includes("تغيّرت الإعدادات"),
      });
    } finally {
      setSaving(false);
    }
  }

  if (settings === undefined)
    return (
      <div className="space-y-3" dir="rtl">
        <h1 className="text-2xl font-bold">الإعدادات</h1>
        <p role="status" className="text-sm text-muted-foreground">
          جارٍ تحميل الإعدادات...
        </p>
      </div>
    );

  const existingBanner = settings?.bannerImage;
  const previewUrl =
    banner.kind === "new" ? banner.preview : existingBanner?.secureUrl;

  return (
    <div className="space-y-5" dir="rtl">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">الإعدادات</h1>
        <p className="text-sm text-muted-foreground">
          بيانات التواصل والبنر والروابط الاجتماعية الظاهرة في الموقع.
        </p>
      </header>

      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Card>
          <CardContent className="space-y-4 py-4">
            <h2 className="font-bold">البنر الرئيسي</h2>
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-bold">عنوان البنر (اختياري)</span>
              <Input
                value={fields.bannerTitle}
                onChange={(event) => set("bannerTitle", event.target.value)}
                disabled={saving}
                maxLength={150}
              />
            </label>
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt={fields.bannerAlt || "صورة البنر"}
                  className="max-h-48 w-full rounded-lg object-cover"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={removeBanner}
                    disabled={saving || uploading}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    إزالة الصورة
                  </Button>
                </div>
              </div>
            ) : null}
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-bold">النص البديل للصورة (اختياري)</span>
              <Input
                value={fields.bannerAlt}
                onChange={(event) => set("bannerAlt", event.target.value)}
                disabled={saving}
                maxLength={300}
              />
            </label>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
                <ImagePlus className="size-4" aria-hidden="true" />
                صورة البنر
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={saving || uploading}
                  onChange={(event) => {
                    void chooseBanner(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              {uploading ? (
                <p role="status" className="text-sm text-muted-foreground">
                  جارٍ رفع الصورة والتحقق منها...{" "}
                  <bdi dir="ltr">{formatPercent(progress)}</bdi>
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                تُرفع الصورة وتُتحقق منها قبل الحفظ. إزالة الصورة لا تحذفها فعليًا
                إلا بعد حفظ الإعدادات.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 py-4">
            <h2 className="font-bold">بيانات التواصل</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm">
                <span className="font-bold">رقم الهاتف (اختياري)</span>
                <Input
                  value={fields.phone}
                  onChange={(event) => set("phone", event.target.value)}
                  dir="ltr"
                  inputMode="tel"
                  disabled={saving}
                />
              </label>
              <label className="flex flex-col gap-2 text-sm">
                <span className="font-bold">رقم واتساب (اختياري)</span>
                <Input
                  value={fields.whatsappNumber}
                  onChange={(event) =>
                    set("whatsappNumber", event.target.value)
                  }
                  dir="ltr"
                  inputMode="tel"
                  disabled={saving}
                />
              </label>
              <label className="flex flex-col gap-2 text-sm sm:col-span-2">
                <span className="font-bold">البريد الإلكتروني (اختياري)</span>
                <Input
                  value={fields.email}
                  onChange={(event) => set("email", event.target.value)}
                  dir="ltr"
                  inputMode="email"
                  disabled={saving}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              ترك أي حقل فارغًا يمسح قيمته عند الحفظ.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 py-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">الروابط الاجتماعية</h2>
              <Button
                type="button"
                variant="outline"
                disabled={saving || fields.socialLinks.length >= 20}
                onClick={() =>
                  set("socialLinks", [
                    ...fields.socialLinks,
                    { label: "", url: "" },
                  ])
                }
              >
                <Plus className="size-4" aria-hidden="true" />
                إضافة رابط
              </Button>
            </div>
            {fields.socialLinks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                لا توجد روابط اجتماعية. أضف رابطًا عند الحاجة.
              </p>
            ) : (
              fields.socialLinks.map((link, index) => (
                <div
                  key={index}
                  className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <label className="flex flex-col gap-2 text-sm">
                    <span className="font-bold">الاسم</span>
                    <Input
                      value={link.label}
                      onChange={(event) =>
                        setLink(index, "label", event.target.value)
                      }
                      disabled={saving}
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm">
                    <span className="font-bold">الرابط</span>
                    <Input
                      value={link.url}
                      onChange={(event) =>
                        setLink(index, "url", event.target.value)
                      }
                      dir="ltr"
                      inputMode="url"
                      disabled={saving}
                    />
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="حذف الرابط"
                    disabled={saving}
                    onClick={() =>
                      set(
                        "socialLinks",
                        fields.socialLinks.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={saving || uploading}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            {saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
          </Button>
          {feedback?.stale ? (
            <Button
              type="button"
              variant="outline"
              onClick={resetFromServer}
              disabled={saving}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              تحميل أحدث نسخة
            </Button>
          ) : null}
          {feedback ? (
            <p
              className={
                feedback.kind === "error"
                  ? "text-sm text-destructive"
                  : "text-sm"
              }
              role={feedback.kind === "error" ? "alert" : "status"}
            >
              {feedback.text}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
