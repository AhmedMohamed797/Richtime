import { Heart, Package, Search, Tag } from "lucide-react";
import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";

import { adminSectionRoutes } from "@/app/admin-routes";
import { PublicLayout } from "@/components/layout/public-layout";
import { HomePage } from "@/pages/home-page";
import {
  CategoryPage,
  NotFoundPage,
  PlaceholderPage,
} from "@/pages/placeholder-pages";
const AdminLoginPage = lazy(() =>
  import("@/pages/admin-login-page").then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const AdminPageModule = lazy(() =>
  import("@/pages/admin-page").then((m) => ({ default: m.AdminPage })),
);
const ProtectedAdminShell = lazy(() =>
  import("@/pages/admin-page").then((m) => ({
    default: m.ProtectedAdminShell,
  })),
);

const DevAdminLayout = import.meta.env.DEV
  ? lazy(() =>
      import("@/pages/dev-admin-layout").then((module) => ({
        default: module.DevAdminLayout,
      })),
    )
  : null;

function AdminLoading() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <p role="status" aria-live="polite">
        جارٍ تحميل واجهة الإدارة...
      </p>
    </main>
  );
}

// The data router lets dirty forms block internal links and history navigation.
function createAppRouter() {
  return createBrowserRouter(
    createRoutesFromElements(
      <>
        <Route
          path="admin/login"
          element={
            <Suspense fallback={<AdminLoading />}>
              <AdminLoginPage />
            </Suspense>
          }
        />
        <Route
          path="admin"
          element={
            <Suspense fallback={<AdminLoading />}>
              <AdminPageModule />
            </Suspense>
          }
        >
          <Route
            element={
              <Suspense fallback={<AdminLoading />}>
                <ProtectedAdminShell />
              </Suspense>
            }
          >
            {adminSectionRoutes()}
          </Route>
        </Route>
        {DevAdminLayout ? (
          <Route
            path="dev/admin-layout"
            element={
              <Suspense
                fallback={
                  <main className="grid min-h-dvh place-items-center px-4">
                    <p role="status">جارٍ تحميل معاينة التخطيط...</p>
                  </main>
                }
              >
                <DevAdminLayout />
              </Suspense>
            }
          >
            {adminSectionRoutes({ preview: true })}
          </Route>
        ) : null}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="categories/:slug" element={<CategoryPage />} />
          <Route
            path="offers"
            element={
              <PlaceholderPage
                title="العروض"
                description="ستظهر العروض هنا عند إضافة المنتجات المعروضة."
                icon={Tag}
              />
            }
          />
          <Route
            path="products/:slug"
            element={
              <PlaceholderPage
                title="تفاصيل المنتج"
                description="ستتوفر تفاصيل المنتجات بعد إضافة بيانات الكتالوج."
                icon={Package}
              />
            }
          />
          <Route
            path="search"
            element={
              <PlaceholderPage
                title="البحث"
                description="سيُتاح البحث بعد إضافة بيانات الكتالوج."
                icon={Search}
              />
            }
          />
          <Route
            path="favorites"
            element={
              <PlaceholderPage
                title="المفضلة"
                description="سيُتاح حفظ المنتجات المفضلة في مرحلة لاحقة."
                icon={Heart}
              />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </>,
    ),
  );
}

const router = createAppRouter();

export function App() {
  return <RouterProvider router={router} />;
}
