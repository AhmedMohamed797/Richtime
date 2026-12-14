import type { AdminCategories, AdminProduct } from "@/lib/product-form";
import { formIssue, initialFields, productArgs } from "@/lib/product-form";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Trash2 } from "lucide-react";

export type ProductAction = "publish" | "unpublish" | "delete";

export const actionCopy = {
  publish: {
    label: "نشر المنتج",
    confirm: "سيظهر المنتج للزوار. هل تريد نشره؟",
    success: "تم نشر المنتج.",
  },
  unpublish: {
    label: "إلغاء النشر",
    confirm:
      "سيختفي المنتج من المتجر وتبقى بياناته وصوره محفوظة. هل تريد إلغاء النشر؟",
    success: "تم إلغاء النشر.",
  },
  delete: {
    label: "حذف المنتج",
    confirm:
      "سيُحذف المنتج نهائيًا وتُرسل صوره غير المرتبطة للتنظيف. لا يمكن التراجع. هل تريد الحذف؟",
    success: "تم حذف المنتج.",
  },
};

export function ProductPublication({
  product,
  categories,
  dirty,
  changed,
  busy,
  run,
}: {
  product?: AdminProduct;
  categories: AdminCategories;
  dirty: boolean;
  changed: boolean;
  busy: boolean;
  run: (action: ProductAction) => void;
}) {
  const category = categories.find(
    (row) => row.id === product?.data.categoryId,
  );
  const visibleCategory =
    category?.isActive && category.syncCursor === undefined;
  const active = product?.isActive || product?.isPublished;
  const visible = product?.isPublished && visibleCategory;
  const status = !product
    ? "مسودة جديدة"
    : visible
      ? "منشور"
      : active
        ? "نشط وغير ظاهر حاليًا"
        : "مسودة غير منشورة";
  const reasons: string[] = [];
  if (product && !active) {
    if (!visibleCategory) reasons.push("اختر قسمًا ظاهرًا واكتمل تحديثه.");
    if (!product.data.description.trim()) reasons.push("أضف وصفًا للمنتج.");
    if (
      !product.gallery?.length ||
      product.gallery.filter((i) => i.isPrimary).length !== 1
    )
      reasons.push("احفظ صورة رئيسية واحدة.");
    if (
      product.gallery?.some(
        (i) => !product.previews.some((p) => p.assetId === i.assetId),
      )
    )
      reasons.push("راجع ارتباط الصور الموثّقة.");
    if (visibleCategory && product.data.description.trim()) {
      try {
        productArgs(initialFields(product), categories, true);
      } catch (error) {
        reasons.push(formIssue(error).message);
      }
    }
  }
  const disabled = busy || dirty || changed;
  return (
    <section
      aria-label="حالة النشر"
      className="space-y-3 rounded-xl border bg-card p-4 text-sm leading-relaxed"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold">حالة النشر</h2>
        <span className="rounded-full bg-secondary px-3 py-1 font-bold">
          {status}
        </span>
      </div>
      {product && (
        <>
          {product.gallery === null && (
            <p role="alert">
              تحتاج مراجع الصور إلى المراجعة قبل التعديل أو الحذف. يمكنك إلغاء
              النشر.
            </p>
          )}
          {dirty || changed ? (
            <p>
              احفظ تغييراتك أو تجاهلها وراجع أحدث نسخة قبل تغيير حالة النشر أو
              الحذف.
            </p>
          ) : reasons.length ? (
            <ul className="list-inside list-disc">
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : (
            !active && (
              <p>البيانات جاهزة للنشر. سيتحقق الخادم من الصور عند النشر.</p>
            )
          )}
          {active && !visibleCategory && (
            <p>المنتج غير ظاهر لأن القسم مخفي أو قيد التحديث.</p>
          )}
          {product.data.stock === 0 && (
            <p className="text-muted-foreground">
              عند النشر يظهر المنتج كغير متوفر، من دون روابط شراء.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {active ? (
              <Button
                type="button"
                className="min-h-11"
                variant="outline"
                disabled={disabled}
                onClick={() => run("unpublish")}
              >
                <EyeOff aria-hidden="true" />
                إلغاء النشر
              </Button>
            ) : (
              <Button
                type="button"
                className="min-h-11"
                disabled={disabled || !!reasons.length}
                onClick={() => run("publish")}
              >
                <Eye aria-hidden="true" />
                نشر المنتج
              </Button>
            )}
            <Button
              type="button"
              className="min-h-11"
              variant="destructive"
              disabled={disabled || product.gallery === null}
              onClick={() => run("delete")}
            >
              <Trash2 aria-hidden="true" />
              حذف المنتج
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
