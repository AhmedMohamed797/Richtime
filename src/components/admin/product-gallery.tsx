import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from "lucide-react";
import { ProductImage } from "@/components/media/product-image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatNumber, formatPercent } from "@/lib/numbers";
import type { Slot, useProductGallery } from "./use-product-gallery";

type GalleryEditor = ReturnType<typeof useProductGallery>;
const accept = "image/jpeg,image/png,image/webp";
const phases = {
  queued: "بانتظار الرفع",
  preparing: "جارٍ ضغط الصورة…",
  sending: "جارٍ الرفع",
  verifying: "جارٍ التحقق…",
  failed: "فشل الرفع",
};

function Preview({ slot, index }: { slot: Slot; index: number }) {
  const image = useRef<HTMLImageElement>(null);
  const file = slot.upload?.preview ?? slot.local;
  const alt = slot.alt || "صورة المنتج " + formatNumber(index + 1);
  useEffect(() => {
    if (!file || !image.current) return;
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (file)
    return (
      <img
        ref={image}
        alt={alt}
        className="size-20 rounded-lg border bg-muted object-contain"
      />
    );
  if (slot.remote)
    return <ProductImage {...slot.remote} alt={alt} className="w-20" />;
  return (
    <div className="grid size-20 place-items-center rounded-lg bg-muted">
      <ImagePlus aria-hidden="true" />
    </div>
  );
}

export function ProductGallery({ editor }: { editor: GalleryEditor }) {
  const { slots, select, move, primary, remove, describe } = editor;
  const picker = useRef<HTMLInputElement>(null);
  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-lg">
          صور المنتج{" "}
          <span className="text-sm text-muted-foreground">
            <bdi dir="ltr">{formatNumber(slots.length)}</bdi> من{" "}
            <bdi dir="ltr">{formatNumber(6)}</bdi>
          </span>
        </CardTitle>
        <p className="leading-relaxed text-muted-foreground">
          اختر صور JPG أو PNG أو WebP حتى 15 ميجابايت للصورة. يبدأ الضغط والرفع
          تلقائيًا. تُنظّف الصور غير المحفوظة بعد 24 ساعة من آخر تحقق أو تجديد
          للحماية أثناء فتح المحرّر.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          type="file"
          hidden
          ref={picker}
          accept={accept}
          multiple
          aria-label="اختيار صور المنتج"
          onChange={(event) => {
            select(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <Button
          className="min-h-11"
          variant="outline"
          type="button"
          disabled={slots.length >= 6}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus aria-hidden="true" /> إضافة صور
        </Button>
        {editor.notice && (
          <p role="alert" className="text-destructive">
            {editor.notice}
          </p>
        )}
        <ol
          aria-label="ترتيب صور المنتج"
          className="grid min-w-0 gap-3 lg:grid-cols-2"
        >
          {slots.map((slot, index) => {
            const job = slot.upload;
            const n = formatNumber(index + 1);
            return (
              <li
                key={slot.key}
                className="min-w-0 space-y-3 rounded-xl border bg-background p-3"
              >
                <div className="flex items-center gap-3">
                  <div className="shrink-0">
                    <Preview slot={slot} index={index} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-bold">
                      الصورة <bdi dir="ltr">{n}</bdi>
                      {slot.isPrimary ? " · الرئيسية" : ""}
                    </p>
                    {job ? (
                      <div role="status">
                        <p className="truncate" dir="auto">
                          {job.file.name}
                        </p>
                        {job.error ? (
                          <p role="alert" className="text-destructive">
                            {job.error}
                          </p>
                        ) : (
                          <p>
                            {phases[job.phase]}{" "}
                            {job.phase === "sending" && (
                              <bdi dir="ltr">{formatPercent(job.progress)}</bdi>
                            )}
                          </p>
                        )}
                        {job.phase === "sending" && (
                          <progress
                            className="w-full"
                            value={job.progress}
                            max={100}
                            aria-label={"تقدم رفع الصورة " + n}
                          />
                        )}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">
                        {slot.local ? "تم التحقق · بانتظار الحفظ" : "محفوظة"}
                      </p>
                    )}
                  </div>
                </div>
                {job ? (
                  <div className="flex flex-wrap gap-2">
                    {job.phase === "failed" && (
                      <Button
                        className="min-h-11"
                        type="button"
                        onClick={() => select([job.file], slot)}
                      >
                        إعادة المحاولة
                      </Button>
                    )}
                    <Button
                      className="min-h-11"
                      variant="outline"
                      type="button"
                      onClick={() => remove(slot, true)}
                    >
                      {slot.assetId
                        ? "إلغاء الاستبدال"
                        : job.phase === "failed"
                          ? "تجاهل الصورة"
                          : "إلغاء الرفع"}
                    </Button>
                  </div>
                ) : (
                  <>
                    <label className="flex flex-col gap-2">
                      وصف الصورة <bdi dir="ltr">{n}</bdi>
                      <Input
                        className="min-h-11"
                        value={slot.alt ?? ""}
                        onChange={(e) => describe(slot.key, e.target.value)}
                        maxLength={300}
                        placeholder="وصف بديل اختياري"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="size-11"
                        aria-label={"تقديم الصورة " + n}
                        disabled={!index}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="size-11"
                        aria-label={"تأخير الصورة " + n}
                        disabled={index === slots.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        variant={slot.isPrimary ? "default" : "outline"}
                        className="min-h-11"
                        aria-pressed={slot.isPrimary}
                        onClick={() => primary(slot.key)}
                      >
                        <Star aria-hidden="true" />
                        رئيسية
                      </Button>
                      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3 font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
                        استبدال
                        <input
                          className="sr-only"
                          type="file"
                          aria-label={"استبدال الصورة " + n}
                          accept={accept}
                          onChange={(event) => {
                            select(Array.from(event.target.files ?? []), slot);
                            event.target.value = "";
                          }}
                        />
                      </label>
                      <Button
                        type="button"
                        variant="destructive"
                        className="min-h-11"
                        aria-label={"إزالة الصورة " + n}
                        onClick={() => remove(slot)}
                      >
                        <Trash2 aria-hidden="true" />
                        إزالة
                      </Button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ol>
        {editor.blocked && (
          <p role="status" className="font-bold">
            {editor.needsPrimary
              ? "اختر صورة رئيسية للمنتج النشط."
              : "انتظر اكتمال الرفع أو ألغِ الصور غير المكتملة قبل الحفظ."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
