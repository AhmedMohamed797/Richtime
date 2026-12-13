import { Link } from "react-router";

import {
  adminHref,
  adminNavItems,
  type AdminDestination,
} from "@/components/admin/admin-navigation";
import { PendingBadge } from "@/components/admin/pending-badge";
import { EmptyState } from "@/components/shared/content-states";
import { Card, CardContent } from "@/components/ui/card";
import { useAdminChrome } from "@/components/admin/admin-chrome";

const metrics = [
  {
    label: "إجمالي المنتجات",
    detail: "سيُربط لاحقًا باستعلام محدود للمنتجات، من غير فحص كامل للجدول.",
  },
  {
    label: "المنتجات المنشورة",
    detail: "عدد المنتجات المنشورة غير متاح حتى ربط حالة النشر الفعلية.",
  },
  {
    label: "المنتجات غير المتوفرة",
    detail: "حالة نفاد المخزون غير متاحة حتى ربط الكمية المعتمدة لكل منتج.",
  },
  {
    label: "العروض النشطة",
    detail: "عدد العروض النشطة غير متاح حتى ربط منتجات العروض المنشورة.",
  },
];

export function AdminDashboardPage() {
  const { basePath } = useAdminChrome();
  const actions = adminNavItems.filter((item) => item.id !== "overview");

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold sm:text-3xl">نظرة عامة</h1>
          <PendingBadge>بانتظار الربط</PendingBadge>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          هذه الصفحة تجهّز مواضع المؤشرات والإجراءات السريعة. لا يوجد استعلام
          كتالوج، ولا تحديث دوري، ولا أرقام تقديرية.
        </p>
      </header>

      <section aria-labelledby="admin-metrics-title" className="space-y-3">
        <h2 id="admin-metrics-title" className="text-lg font-bold">
          مؤشرات الكتالوج
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <li key={metric.label}>
              <Card data-admin-metric="pending">
                <CardContent className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold">{metric.label}</h3>
                    <PendingBadge>غير متاح</PendingBadge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {metric.detail}
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="admin-categories-title" className="space-y-3">
        <h2 id="admin-categories-title" className="text-lg font-bold">
          ملخص الأقسام
        </h2>
        <Card data-admin-summary="categories">
          <CardContent className="space-y-2">
            <PendingBadge>غير متاح</PendingBadge>
            <p className="text-sm leading-relaxed text-muted-foreground">
              ملخص الأقسام بانتظار ربط الأقسام النشطة. لا يُعرض عدد أقسام أو
              منتجات قبل توفر الاستعلام المعتمد.
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="admin-actions-title" className="space-y-3">
        <h2 id="admin-actions-title" className="text-lg font-bold">
          إجراءات سريعة
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {actions.map((action) => (
            <li key={action.id}>
              <QuickAction
                action={action}
                href={adminHref(basePath, action.to)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function QuickAction({
  action,
  href,
}: {
  action: AdminDestination;
  href: string;
}) {
  const Icon = action.icon;
  const canCreate = action.id === "new-product" && href === action.to;
  return (
    <Link
      to={href}
      data-admin-action={canCreate ? "ready" : "pending"}
      className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card p-3 text-card-foreground hover:bg-secondary dark:hover:bg-accent"
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className="font-bold">{action.label}</span>
      {!canCreate && <PendingBadge>غير مكتمل</PendingBadge>}
    </Link>
  );
}

export function AdminSectionPage({
  destination,
}: {
  destination: AdminDestination;
}) {
  const Icon = destination.icon;
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {destination.title}
          </h1>
          <PendingBadge>غير مكتمل</PendingBadge>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {destination.description}
        </p>
      </header>
      <EmptyState
        title="قيد التجهيز"
        description="هذه الصفحة جزء من التخطيط فقط. لا تتوفر عملية حفظ أو تعديل أو حذف."
        icon={Icon}
      />
    </div>
  );
}

export function AdminMissingPage() {
  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold sm:text-3xl">الصفحة غير موجودة</h1>
          <PendingBadge>غير مكتمل</PendingBadge>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          هذا المسار غير موجود داخل لوحة الإدارة.
        </p>
      </header>
      <EmptyState
        title="تعذّر فتح الرابط"
        description="ارجع إلى النظرة العامة. لا تتوفر عملية بديلة من هذه الصفحة."
      />
    </div>
  );
}
