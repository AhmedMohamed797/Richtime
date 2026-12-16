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
const AdminProductPage = lazy(() => import("@/pages/admin-product-page"));
const AdminProductsPage = lazy(() =>
  import("@/pages/admin-products-page").then((m) => ({
    default: m.AdminProductsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("@/pages/admin-settings-page").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

function RouteLoading() {
  return (
    <p role="status" aria-live="polite" className="text-muted-foreground">
      جارٍ تحميل القسم...
    </p>
  );
}

export function adminSectionRoutes({ preview = false } = {}) {
  return [
    ...adminNavItems.map((item) =>
      item.index ? (
        <Route
          key={item.id}
          index
          element={
            <Suspense fallback={<RouteLoading />}>
              {preview ? (
                <AdminSectionPage destination={item} />
              ) : (
                <AdminDashboardPage />
              )}
            </Suspense>
          }
        />
      ) : (
        <Route
          key={item.id}
          path={item.routePath}
          element={
            <Suspense fallback={<RouteLoading />}>
              {item.id === "categories" && !preview ? (
                <AdminCategoriesPage />
              ) : item.id === "products" && !preview ? (
                <AdminProductsPage />
              ) : item.id === "settings" && !preview ? (
                <AdminSettingsPage />
              ) : item.id === "new-product" && !preview ? (
                <AdminProductPage />
              ) : (
                <AdminSectionPage destination={item} />
              )}
            </Suspense>
          }
        />
      ),
    ),
    !preview && (
      <Route
        key="product-edit"
        path="products/:productId/edit"
        element={
          <Suspense fallback={<RouteLoading />}>
            <AdminProductPage />
          </Suspense>
        }
      />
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
