import { useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useBeforeUnload, useBlocker, useLocation } from "react-router";
import { Box, Banknote, ExternalLink, Save } from "lucide-react";
import { useAdminChrome } from "./admin-chrome";
import { ProductGallery } from "./product-gallery";
import {
  actionCopy,
  ProductPublication,
  type ProductAction,
} from "./product-publication";
import { useProductGallery, type Gallery } from "./use-product-gallery";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatEgp } from "@/lib/currency";
import {
  formIssue,
  initialFields,
  productArgs,
  toPiastres,
  type AdminCategories,
  type AdminProduct,
  type Fields,
} from "@/lib/product-form";

function Field({
  name,
  title,
  error,
  hint,
  children,
}: {
  name: keyof Fields;
  title: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={name} className="block font-bold">
        {title}
      </label>
      {children}
      <div id={name + "-help"} className="text-sm leading-relaxed">
        {hint && <p className="text-muted-foreground">{hint}</p>}
        {error && (
          <p role="alert" className="font-semibold text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

const controlStyle =
  "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";

export function ProductForm({
  product,
  categories,
  onSave,
  onAction,
  saved,
}: {
  product?: AdminProduct;
  categories: AdminCategories;
  onSave: (
    args: ReturnType<typeof productArgs> & { gallery?: Gallery },
    revision?: number,
  ) => Promise<void>;
  saved: string;
  onAction: (action: ProductAction, revision: number) => Promise<void>;
}) {
  const [base, setBase] = useState(product);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    setFocus,
    formState: { errors, isDirty: fieldsDirty, isSubmitting },
  } = useForm<Fields>({ defaultValues: initialFields(base) });
  const editor = useProductGallery(base);
  const isDirty = fieldsDirty || editor.dirty;
  const [priceText, previousText] = useWatch({
    control,
    name: ["price", "oldPrice"],
  });
  const price = toPiastres(priceText);
  const oldPrice = toPiastres(previousText);
  const pending = useRef(false);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState("");
  const busy = acting || isSubmitting;
  const locked = product?.gallery === null;
  const { confirmLogout } = useAdminChrome();
  const location = useLocation();
  const changed = base?.updatedAt !== product?.updatedAt;
  async function run(action: ProductAction) {
    if (!base || pending.current || changed || isDirty || busy) return;
    if (!window.confirm(base.data.name + "\n" + actionCopy[action].confirm))
      return;
    pending.current = true;
    setActing(true);
    setActionError("");
    try {
      await onAction(action, base.updatedAt);
    } catch (error) {
      pending.current = false;
      setActing(false);
      setActionError(formIssue(error).message);
    }
  }
  const confirmLeave = () =>
    !isDirty ||
    window.confirm("ستفقد التغييرات غير المحفوظة. هل تريد المتابعة؟");
  useBlocker(({ nextLocation }) => {
    if (pending.current) return !(nextLocation.state?.created && !base);
    return !confirmLeave();
  });
  useImperativeHandle(
    confirmLogout,
    () => () => !pending.current && confirmLeave(),
  );
  useBeforeUnload((event) => {
    if (isDirty || pending.current) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  const field = (name: keyof Fields) => ({
    ...register(name),
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": name + "-help",
  });
  async function submit(values: Fields) {
    if (pending.current || changed || editor.blocked || locked) return;
    pending.current = true;
    clearErrors();
    try {
      const args = productArgs(values, categories, !!base?.isActive);
      if (
        product?.isPublished &&
        !window.confirm(
          "ستظهر التعديلات للزوار فورًا، وستُزال الصور المستبدلة أو المحذوفة. هل تريد حفظ التغييرات؟",
        )
      ) {
        pending.current = false;
        return;
      }
      await onSave(
        editor.gallery ? { ...args, gallery: editor.gallery } : args,
        base?.updatedAt,
      );
    } catch (error) {
      pending.current = false;
      const { field, message } = formIssue(error);
      setError(field, { type: "validate", message });
      if (field !== "root") requestAnimationFrame(() => setFocus(field));
    }
  }

  return (
    <form
      dir="rtl"
      noValidate
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending.current && !changed) void handleSubmit(submit)(event);
      }}
      className="space-y-6"
    >
      <header className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">
          {base ? "تعديل المنتج" : "منتج جديد"}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {product?.isPublished
            ? "التغييرات المحفوظة تظهر للزوار مباشرة."
            : base
              ? "لن يغيّر الحفظ حالة نشر المنتج."
              : "سيُحفظ المنتج كمسودة غير منشورة."}
        </p>
        {!isDirty &&
          !changed &&
          !acting &&
          !actionError &&
          (saved || location.state?.created) && (
            <p role="status" className="font-bold text-success">
              {saved || "تم حفظ المسودة."}
            </p>
          )}
      </header>
      <ProductPublication
        product={product}
        categories={categories}
        dirty={isDirty}
        changed={changed}
        busy={busy}
        run={run}
      />
      {acting && <p role="status">جارٍ تنفيذ العملية…</p>}
      {actionError && !isDirty && (
        <p role="alert" className="text-destructive">
          {actionError}
        </p>
      )}
      <fieldset
        disabled={busy || locked}
        className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Box aria-hidden="true" className="size-5" />
              بيانات المنتج
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field name="name" title="اسم المنتج" error={errors.name?.message}>
              <Input {...field("name")} required className="min-h-11" />
            </Field>
            <Field
              name="categoryId"
              title="القسم"
              error={errors.categoryId?.message}
            >
              <select
                {...field("categoryId")}
                required
                className={controlStyle}
              >
                <option value="">اختر القسم</option>
                {categories.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    disabled={
                      base?.isActive &&
                      (!c.isActive || c.syncCursor !== undefined)
                    }
                  >
                    {c.name}
                    {!c.isActive
                      ? " (مخفي)"
                      : c.syncCursor !== undefined
                        ? " (قيد التحديث)"
                        : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              name="slug"
              title="الرابط المختصر"
              hint={
                base
                  ? "اتركه فارغًا للاحتفاظ بالرابط الحالي."
                  : "اتركه فارغًا لإنشائه من الاسم."
              }
              error={errors.slug?.message}
            >
              <Input {...field("slug")} dir="auto" className="min-h-11" />
            </Field>
            <Field
              name="description"
              title="الوصف"
              error={errors.description?.message}
            >
              <textarea
                {...field("description")}
                rows={5}
                required={base?.isActive}
                className={controlStyle}
              />
            </Field>
            <Field
              name="colors"
              title="الألوان"
              hint="اكتب كل لون في سطر منفصل، حتى ٢٠ لونًا."
              error={errors.colors?.message}
            >
              <textarea
                {...field("colors")}
                rows={3}
                className={controlStyle}
              />
            </Field>
          </CardContent>
        </Card>
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Banknote className="size-5" aria-hidden="true" />
                السعر والمخزون
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field
                name="price"
                title="السعر الحالي (ج.م)"
                error={errors.price?.message}
              >
                <Input
                  {...field("price")}
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0.00"
                  required
                  className="min-h-11 text-right"
                />
              </Field>
              <Field
                name="oldPrice"
                title="السعر قبل الخصم (ج.م)"
                hint="اختياري، ويجب أن يكون أكبر من السعر الحالي."
                error={errors.oldPrice?.message}
              >
                <Input
                  {...field("oldPrice")}
                  inputMode="decimal"
                  dir="ltr"
                  className="min-h-11 text-right"
                />
              </Field>
              {price !== undefined &&
                oldPrice !== undefined &&
                oldPrice > price && (
                  <p className="rounded-lg bg-secondary p-3 font-semibold">
                    قيمة الخصم {formatEgp(oldPrice - price)}
                  </p>
                )}
              <Field
                name="stock"
                title="الكمية المتاحة"
                error={errors.stock?.message}
              >
                <Input
                  {...field("stock")}
                  inputMode="numeric"
                  dir="ltr"
                  required
                  className="min-h-11 text-right"
                />
              </Field>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  {...register("isOffer")}
                  className="size-5 accent-foreground"
                />
                إدراج المنتج ضمن العروض
              </label>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ExternalLink className="size-5" aria-hidden="true" />
                روابط الشراء
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                الروابط اختيارية وتختفي عند نفاد المخزون.
              </p>
              <Field
                name="amazonUrl"
                title="رابط أمازون مصر"
                error={errors.amazonUrl?.message}
              >
                <Input
                  {...field("amazonUrl")}
                  className="min-h-11"
                  type="url"
                  dir="ltr"
                  placeholder="https://www.amazon.eg/"
                />
              </Field>
              <Field
                name="jumiaUrl"
                title="رابط جوميا مصر"
                error={errors.jumiaUrl?.message}
              >
                <Input
                  {...field("jumiaUrl")}
                  className="min-h-11"
                  type="url"
                  dir="ltr"
                  placeholder="https://www.jumia.com.eg/"
                />
              </Field>
            </CardContent>
          </Card>
        </div>
        <ProductGallery editor={editor} />
      </fieldset>
      {changed && !busy && (
        <p role="alert">
          تغيّرت البيانات. حمّل أحدث نسخة قبل الحفظ لتجنب استبدال تعديلات أخرى.
        </p>
      )}
      {errors.root?.message && (
        <p role="alert" className="font-bold text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <Button
          type="submit"
          className="min-h-11 px-5 font-bold"
          disabled={
            busy || locked || changed || editor.blocked || (!!base && !isDirty)
          }
        >
          <Save aria-hidden="true" />
          {isSubmitting ? "جارٍ الحفظ…" : base ? "حفظ التغييرات" : "حفظ المسودة"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy || (!isDirty && !changed)}
          onClick={() => {
            if (confirmLeave()) {
              setBase(product);
              editor.reset(product);
              reset(initialFields(product));
            }
          }}
        >
          {changed ? "تحميل أحدث نسخة" : "تجاهل التغييرات"}
        </Button>
        {isDirty && !isSubmitting && (
          <span className="text-sm text-muted-foreground">
            تغييرات غير محفوظة
          </span>
        )}
      </div>
    </form>
  );
}
