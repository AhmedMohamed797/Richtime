import { Component, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { Link } from "react-router";

import { api } from "../../convex/_generated/api";
import {
  adminHref,
  adminNavItems,
  type AdminDestination,
} from "@/components/admin/admin-navigation";
import { PendingBadge } from "@/components/admin/pending-badge";
import { EmptyState, ErrorState } from "@/components/shared/content-states";
import { Card, CardContent } from "@/components/ui/card";
import { useAdminChrome } from "@/components/admin/admin-chrome";
import { formatNumber } from "@/lib/numbers";

const metricDefinitions = [
  {
    key: "totalProducts" as const,
    label: "إجمالي المنتجات",
    detail: "كل المنتجات المسجلة، بما فيها المسودات.",
  },
  {
    key: "publishedProducts" as const,
    label: "المنتجات المنشورة",
    detail: "كل المنتجات المنشورة إداريًا، بما فيها منتجات الأقسام المخفية.",
  },
  {
    key: "outOfStockProducts" as const,
    label: "المنتجات غير المتوفرة",
    detail: "المنتجات المنشورة التي نفد مخزونها (الكمية صفر).",
  },
  {
    key: "activeOffers" as const,
    label: "العروض النشطة",
    detail: "العروض المنشورة داخل الأقسام الظاهرة، بما فيها غير المتوفرة.",
  },
];

class DashboardErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="space-y-5">
          <ErrorState
            title="تعذّر تحميل المؤشرات"
            description="حدث خطأ أثناء قراءة مؤشرات الكتالوج. أعد تحميل الصفحة للمحاولة مرة أخرى."
          />
        </div>
      );
    }
    return this.props.children;
  }
}

function DashboardLoading({ label }: { label: string }) {
  return (
    <Card>
      <CardContent className="py-8 text-sm text-muted-foreground" role="status">
        {label}
      </CardContent>
    </Card>
  );
}

function DashboardContent() {
  const { basePath } = useAdminChrome();
  const actions = adminNavItems.filter((item) => item.id !== "overview");
  const result = useQuery(api.products.dashboardMetrics, {});

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold sm:text-3xl">نظرة عامة</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          مؤشرات الكتالوج المباشرة من عدادات المعاملات، دون فحص كامل لجدول
          المنتجات.
        </p>
      </header>

      <section aria-labelledby="admin-metrics-title" className="space-y-3">
        <h2 id="admin-metrics-title" className="text-lg font-bold">
          مؤشرات الكتالوج
        </h2>
        {result === undefined ? (
          <DashboardLoading label="جارٍ تحميل المؤشرات..." />
        ) : result.status !== "ready" ? (
          <ErrorState
            title="المؤشرات غير متاحة"
            description="بيانات العدادات تحتاج إلى إعادة بناء من الإجراء التشغيلي المخصص قبل عرض الأرقام."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metricDefinitions.map((metric) => {
              const value = result.metrics[metric.key];
              return (
                <li key={metric.key}>
                  <Card data-admin-metric={metric.key}>
                    <CardContent className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold">{metric.label}</h3>
                      </div>
                      <p
                        className="text-3xl font-bold tabular-nums"
                        data-admin-metric-value={value}
                      >
                        <bdi dir="ltr">{formatNumber(value)}</bdi>
                      </p>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {metric.detail}
                      </p>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-categories-title" className="space-y-3">
        <h2 id="admin-categories-title" className="text-lg font-bold">
          ملخص الأقسام
        </h2>
        {result === undefined ? (
          <DashboardLoading label="جارٍ تحميل ملخص الأقسام..." />
        ) : result.status !== "ready" ? (
          <ErrorState
            title="ملخص الأقسام غير متاح"
            description="تظهر ملخصات الأقسام بعد اكتمال إعادة بناء عدادات الكتالوج."
          />
        ) : (
          <Card data-admin-summary="categories">
            <CardContent className="space-y-3">
              {result.categories.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  لا توجد أقسام بعد. استخدم صفحة الأقسام لتهيئة الأقسام
                  المعتمدة.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {result.categories.map((category) => (
                    <li
                      key={category.id}
                      data-category-slug={category.slug}
                      data-category-visible={category.visible}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{category.name}</span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold ${
                            category.visible
                              ? "border-success/40 bg-success/10 text-success"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {category.visible
                            ? "ظاهر"
                            : category.syncPending
                              ? "قيد المزامنة"
                              : "مخفي"}
                        </span>
                      </div>
                      <dl className="flex flex-wrap items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <dt className="text-muted-foreground">الإجمالي</dt>
                          <dd className="tabular-nums">
                            <bdi dir="ltr">
                              {formatNumber(category.totalProducts)}
                            </bdi>
                          </dd>
                        </div>
                        <div className="flex items-center gap-1">
                          <dt className="text-muted-foreground">المنشور</dt>
                          <dd className="tabular-nums">
                            <bdi dir="ltr">
                              {formatNumber(category.publishedProducts)}
                            </bdi>
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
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

export function AdminDashboardPage() {
  return (
    <DashboardErrorBoundary>
      <DashboardContent />
    </DashboardErrorBoundary>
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
  const ready = href === action.to;
  return (
    <Link
      to={href}
      data-admin-action={ready ? "ready" : "pending"}
      className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card p-3 text-card-foreground hover:bg-secondary dark:hover:bg-accent"
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className="font-bold">{action.label}</span>
      {!ready && <PendingBadge>غير مكتمل</PendingBadge>}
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
