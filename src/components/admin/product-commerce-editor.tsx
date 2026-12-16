import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Loader2 } from "lucide-react";

import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { discountPercent } from "@/lib/discount";
import { formatPercent } from "@/lib/numbers";
import { priceText, toPiastres } from "@/lib/product-form";
import {
  commerceArgs,
  commerceIssue,
  draftFrom,
  type CommerceDraft,
} from "@/lib/product-commerce";

type Feedback = { kind: "success" | "error"; text: string };

export function ProductCommerceEditor({
  productId,
  onClose,
}: {
  productId: Id<"products">;
  onClose: () => void;
}) {
  const detail = useQuery(api.products.getAdmin, { id: productId });
  const update = useMutation(api.products.updateCommerceAdmin);
  const [draft, setDraft] = useState<CommerceDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  if (detail === undefined)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        جارٍ تحميل بيانات المنتج...
      </p>
    );
  if (detail === null)
    return (
      <p className="text-sm text-destructive" role="alert">
        لم يعد المنتج موجودًا.
      </p>
    );

  const values = draft ?? draftFrom(detail);
  const currentRevision = detail.updatedAt;
  const previewPrice = toPiastres(values.price);
  const previewOld = values.oldPrice.trim()
    ? toPiastres(values.oldPrice)
    : undefined;
  const discount =
    previewPrice === undefined
      ? undefined
      : discountPercent(previewPrice, previewOld);

  function updateField<K extends keyof CommerceDraft>(
    field: K,
    value: CommerceDraft[K],
  ) {
    setDraft({ ...values, [field]: value });
    setFeedback(null);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const args = commerceArgs(values);
      const result = await update({
        id: productId,
        expectedUpdatedAt: currentRevision,
        ...args,
      });
      // Keep exactly what the server persisted; blank optional values stay cleared.
      setDraft({
        price: priceText(result.price),
        oldPrice: priceText(result.oldPrice),
        stock: String(result.stock),
        isOffer: result.isOffer,
        amazonUrl: args.amazonUrl ?? "",
        jumiaUrl: args.jumiaUrl ?? "",
      });
      setFeedback({ kind: "success", text: "تم حفظ التعديل السريع." });
    } catch (error) {
      setFeedback({ kind: "error", text: commerceIssue(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3"
      aria-label="تعديل سريع للأسعار والمخزون"
      data-commerce-editor={productId}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-bold">السعر (بالجنيه)</span>
          <Input
            value={values.price}
            onChange={(event) => updateField("price", event.target.value)}
            inputMode="decimal"
            dir="ltr"
            disabled={saving}
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-bold">السعر السابق (اختياري)</span>
          <Input
            value={values.oldPrice}
            onChange={(event) => updateField("oldPrice", event.target.value)}
            inputMode="decimal"
            dir="ltr"
            disabled={saving}
            placeholder="اتركه فارغًا لمسح الخصم"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-bold">المخزون</span>
          <Input
            value={values.stock}
            onChange={(event) => updateField("stock", event.target.value)}
            inputMode="numeric"
            dir="ltr"
            disabled={saving}
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-bold">رابط أمازون (اختياري)</span>
          <Input
            value={values.amazonUrl}
            onChange={(event) => updateField("amazonUrl", event.target.value)}
            inputMode="url"
            dir="ltr"
            disabled={saving}
            placeholder="https://www.amazon.eg/..."
          />
        </label>
        <label className="flex flex-col gap-2 text-sm">
          <span className="font-bold">رابط جوميا (اختياري)</span>
          <Input
            value={values.jumiaUrl}
            onChange={(event) => updateField("jumiaUrl", event.target.value)}
            inputMode="url"
            dir="ltr"
            disabled={saving}
            placeholder="https://jumia.com.eg/..."
          />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={values.isOffer}
            onChange={(event) => updateField("isOffer", event.target.checked)}
            disabled={saving}
          />
          <span className="font-bold">ضمن العروض</span>
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        {discount === undefined ? (
          "بدون خصم حالي."
        ) : (
          <>
            الخصم المحتسب <bdi dir="ltr">{formatPercent(discount)}</bdi> من
            السعر السابق.
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {saving ? "جارٍ الحفظ..." : "حفظ التعديل السريع"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={saving}
        >
          إغلاق
        </Button>
        {feedback ? (
          <p
            className={
              feedback.kind === "error"
                ? "text-sm text-destructive"
                : "text-sm text-foreground"
            }
            role={feedback.kind === "error" ? "alert" : "status"}
          >
            {feedback.text}
          </p>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        القيمة الفارغة للسعر السابق أو الروابط تمسحها. تغيير المخزون إلى صفر
        يخفي روابط الشراء ويُبقي المنتج ظاهرًا.
      </p>
    </form>
  );
}
