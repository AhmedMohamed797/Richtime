import { Route } from "react-router";
import { lazy, Suspense } from "react";

import { adminNavItems } from "@/components/admin/admin-navigation";
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin-dashboard-page").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminMissingPage = lazy(() =>
  import("@/pages/admin-dashboard-page").then((m) => ({
    default: m.AdminMissingPage,
  })),
);
const AdminSectionPage = lazy(() =>
  import("@/pages/admin-dashboard-page").then((m) => ({
    default: m.AdminSectionPage,
  })),
);
const AdminCategoriesPage = lazy(() =>
  import("@/pages/admin-categories-page").then((m) => ({
    default: m.AdminCategoriesPage,
  })),
);

function RouteLoading() {
  return (
    <p role="status" aria-live="polite" className="text-muted-foreground">
      جارٍ تحميل القسم...
    </p>
  );
}

export function adminSectionRoutes() {
  return [
    ...adminNavItems.map((item) =>
      item.index ? (
        <Route
          key={item.id}
          index
          element={
            <Suspense fallback={<RouteLoading />}>
              <AdminDashboardPage />
            </Suspense>
          }
        />
      ) : (
        <Route
          key={item.id}
          path={item.routePath}
          element={
            <Suspense fallback={<RouteLoading />}>
              {item.id === "categories" &&
              typeof window !== "undefined" &&
              window.location.pathname.startsWith("/admin/categories") ? (
                <AdminCategoriesPage />
              ) : (
                <AdminSectionPage destination={item} />
              )}
            </Suspense>
          }
        />
      ),
    ),
    <Route
      key="missing"
      path="*"
      element={
        <Suspense fallback={<RouteLoading />}>
          <AdminMissingPage />
        </Suspense>
      }
    />,
  ];
}
