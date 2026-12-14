import { useMutation, useQuery } from "convex/react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { categoryIconIds } from "../../shared/categories";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Category = {
  id: Id<"categories">;
  name: string;
  slug: string;
  description?: string;
  icon?: (typeof categoryIconIds)[number];
  isActive: boolean;
  sortOrder: number;
};

type Confirmation =
  { type: "delete"; category: Category } | { type: "initialize" } | null;

function arabicError(error: unknown) {
  const code =
    typeof error === "object" && error && "data" in error
      ? (error as { data?: { code?: string } }).data?.code
      : undefined;
  const messages: Record<string, string> = {
    ADMIN_NOT_CONFIGURED: "إعداد هوية المسؤول غير مكتمل.",
    UNAUTHENTICATED: "يجب تسجيل الدخول قبل إدارة الأقسام.",
    UNAUTHORIZED_ADMIN: "حسابك غير مخول لإدارة الأقسام.",
    CATEGORY_REFERENCED: "لا يمكن حذف هذا القسم لأنه مرتبط بمنتجات موجودة.",
    INVALID_NAME: "اسم القسم غير صالح.",
    TEXT_LENGTH: "طول الاسم أو الوصف خارج الحدود المسموح بها.",
    INVALID_INTEGER: "ترتيب القسم يجب أن يكون رقماً صحيحاً غير سالب.",
    INVALID_ORDER: "ترتيب الأقسام غير صالح.",
    CATEGORY_LIMIT: "عدد الأقسام يتجاوز الحد المدعوم.",
  };
  return code
    ? (messages[code] ?? "تعذّر تنفيذ العملية. أعد المحاولة.")
    : "تعذّر تنفيذ العملية. أعد المحاولة.";
}

export function AdminCategoriesPage() {
  const categories = useQuery(api.categories.listAdmin, {});
  const initialize = useMutation(api.categories.initializeApproved);
  const save = useMutation(api.categories.saveAdmin);
  const remove = useMutation(api.categories.deleteAdmin);
  const reorder = useMutation(api.categories.reorderAdmin);
  const [editing, setEditing] = useState<Record<string, Partial<Category>>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  const dirty = Object.keys(editing).length > 0;
  const confirmLeave = () =>
    !dirty ||
    window.confirm(
      "ستفقد التغييرات غير المحفوظة على الأقسام. هل تريد المتابعة؟",
    );
  useBlocker(() => !confirmLeave());
  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  async function run(
    key: string,
    operation: () => Promise<unknown>,
    success: string,
  ) {
    if (submitting) return;
    setSubmitting(key);
    setError("");
    setStatus("");
    try {
      await operation();
      setStatus(success);
    } catch (caught) {
      setError(arabicError(caught));
    } finally {
      setSubmitting(null);
    }
  }

  function validate(category: Category) {
    const length = Array.from(category.name.trim()).length;
    if (length < 2 || length > 150)
      return "اسم القسم يجب أن يكون من حرفين إلى 150 حرفاً.";
    if ((category.description?.trim().length ?? 0) > 5000)
      return "الوصف لا يمكن أن يتجاوز 5000 حرف.";
    if (!Number.isSafeInteger(category.sortOrder) || category.sortOrder < 0)
      return "ترتيب القسم يجب أن يكون رقماً صحيحاً غير سالب.";
    return null;
  }

  async function saveCategory(category: Category) {
    const validation = validate(category);
    if (validation) {
      setError(validation);
      return;
    }
    await run(
      `save:${category.id}`,
      async () => {
        await save({
          id: category.id,
          data: {
            name: category.name.trim(),
            description: category.description?.trim() || undefined,
            icon: category.icon,
            isActive: category.isActive,
            sortOrder: category.sortOrder,
          },
        });
        setEditing((current) => {
          // Keep any edits made while the save was in flight.
          if (
            !current[category.id] ||
            current[category.id] !== editing[category.id]
          )
            return current;
          const next = { ...current };
          delete next[category.id];
          return next;
        });
      },
      "تم حفظ تغييرات القسم.",
    );
  }

  async function move(index: number, direction: -1 | 1) {
    if (!categories) return;
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const ids = categories.map((category) => category.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await run(
      "reorder",
      () =>
        reorder({
          ids,
        }),
      "تم تحديث ترتيب الأقسام.",
    );
  }

  async function confirmAction() {
    if (!confirmation) return;
    if (confirmation.type === "initialize") {
      await run(
        "initialize",
        () => initialize({}),
        "تمت تهيئة الأقسام المعتمدة.",
      );
    } else {
      await run(
        `delete:${confirmation.category.id}`,
        () =>
          remove({
            id: confirmation.category.id,
          }),
        "تم حذف القسم.",
      );
    }
    setConfirmation(null);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold sm:text-3xl">الأقسام</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            إدارة الأقسام الستة الحقيقية فقط. قسم العروض يُدار تلقائيًا من علامة
            العرض بالمنتج.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setConfirmation({ type: "initialize" })}
          disabled={submitting !== null}
        >
          <Plus aria-hidden="true" />
          تهيئة الأقسام المعتمدة
        </Button>
      </header>

      <div aria-live="polite" className="space-y-2">
        {status ? (
          <p
            role="status"
            className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success"
          >
            {status}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
      </div>

      {categories === undefined ? (
        <Card>
          <CardContent
            className="py-8 text-sm text-muted-foreground"
            role="status"
          >
            جارٍ تحميل الأقسام...
          </CardContent>
        </Card>
      ) : categories.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-8">
            <p className="font-bold">لا توجد أقسام حقيقية بعد.</p>
            <p className="text-sm text-muted-foreground">
              استخدم «تهيئة الأقسام المعتمدة» لإنشاء الأقسام الستة بالترتيب
              المعتمد.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {categories.map((category, index) => {
            const draft = { ...category, ...editing[category.id] };
            const update = (patch: Partial<Category>) =>
              setEditing((current) => ({
                ...current,
                [category.id]: { ...current[category.id], ...patch },
              }));
            return (
              <Card key={category.id} data-category-slug={category.slug}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-3">
                    <span>{category.name}</span>
                    <span
                      className="text-xs font-normal text-muted-foreground"
                      dir="ltr"
                    >
                      /{category.slug}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-2 text-sm">
                      <span className="font-bold">اسم القسم</span>
                      <Input
                        value={draft.name}
                        maxLength={150}
                        onChange={(event) =>
                          update({ name: event.target.value })
                        }
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-sm">
                      <span className="font-bold">الرمز</span>
                      <select
                        className="h-10 w-full rounded-lg border border-input bg-background px-3"
                        value={draft.icon ?? ""}
                        onChange={(event) =>
                          update({
                            icon: event.target.value
                              ? (event.target.value as Category["icon"])
                              : undefined,
                          })
                        }
                      >
                        <option value="">بدون رمز</option>
                        {categoryIconIds.map((icon) => (
                          <option key={icon} value={icon}>
                            {icon}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="flex flex-col gap-2 text-sm">
                    <span className="font-bold">الوصف</span>
                    <textarea
                      className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2"
                      maxLength={5000}
                      value={draft.description ?? ""}
                      onChange={(event) =>
                        update({ description: event.target.value })
                      }
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-2 text-sm">
                      <span className="font-bold">الترتيب</span>
                      <Input
                        type="number"
                        min={0}
                        value={draft.sortOrder}
                        onChange={(event) =>
                          update({ sortOrder: Number(event.target.value) })
                        }
                      />
                    </label>
                    <div className="flex items-end gap-2">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`رفع ${category.name} في الترتيب`}
                        disabled={index === 0 || submitting !== null}
                        onClick={() => void move(index, -1)}
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`خفض ${category.name} في الترتيب`}
                        disabled={
                          index === categories.length - 1 || submitting !== null
                        }
                        onClick={() => void move(index, 1)}
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submitting !== null}
                      onClick={() =>
                        void saveCategory({
                          ...draft,
                          isActive: !draft.isActive,
                        })
                      }
                    >
                      {draft.isActive ? (
                        <EyeOff aria-hidden="true" />
                      ) : (
                        <Eye aria-hidden="true" />
                      )}
                      {draft.isActive ? "إخفاء القسم" : "إظهار القسم"}
                    </Button>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={submitting !== null}
                        onClick={() =>
                          setConfirmation({ type: "delete", category })
                        }
                      >
                        <Trash2 aria-hidden="true" />
                        حذف
                      </Button>
                      <Button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => void saveCategory(draft)}
                      >
                        حفظ التغييرات
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    الحالة: {draft.isActive ? "مرئي" : "مخفي"} · الرمز الثابت:{" "}
                    {category.slug}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>العروض — قسم افتراضي مُدار بالنظام</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          لا يُنشأ كسجل قسم ولا يمكن عرضه أو ترتيبه أو حذف قسمه. تظهر المنتجات
          تلقائيًا وفق علامة العرض.
        </CardContent>
      </Card>

      {confirmation ? (
        <dialog
          open
          aria-modal="true"
          aria-labelledby="category-confirm-title"
          className="fixed inset-0 m-auto max-w-md rounded-xl border border-border bg-card p-0 text-card-foreground shadow-xl"
        >
          <div className="space-y-4 p-5">
            <h2 id="category-confirm-title" className="text-lg font-bold">
              {confirmation.type === "delete"
                ? "تأكيد حذف القسم"
                : "تأكيد تهيئة الأقسام"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {confirmation.type === "delete"
                ? `سيتم حذف «${confirmation.category.name}» فقط إذا لم يرتبط بأي منتج.`
                : "ستتم إضافة الأقسام الستة المعتمدة فقط، من دون حذف أو تعديل الأقسام الموجودة."}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmation(null)}
                disabled={submitting !== null}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant={
                  confirmation.type === "delete" ? "destructive" : "default"
                }
                onClick={() => void confirmAction()}
                disabled={submitting !== null}
              >
                {submitting !== null
                  ? "جارٍ التنفيذ..."
                  : confirmation.type === "delete"
                    ? "حذف القسم"
                    : "بدء التهيئة"}
              </Button>
            </div>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
