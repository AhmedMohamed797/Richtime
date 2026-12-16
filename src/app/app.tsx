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
  OffersPage,
} from "@/pages/placeholder-pages";

const FavoritesPage = lazy(() =>
  import("@/pages/favorites-page").then((m) => ({ default: m.FavoritesPage })),
);
const ProductDetailsPage = lazy(() =>
  import("@/pages/product-details-page").then((m) => ({
    default: m.ProductDetailsPage,
  })),
);
const SearchPage = lazy(() =>
  import("@/pages/search-page").then((m) => ({ default: m.SearchPage })),
);

function PageLoading() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <p role="status" aria-live="polite">
        جارٍ تحميل الصفحة...
      </p>
    </main>
  );
}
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
          <Route path="offers" element={<OffersPage />} />
          <Route
            path="products/:slug"
            element={
              <Suspense fallback={<PageLoading />}>
                <ProductDetailsPage />
              </Suspense>
            }
          />
          <Route
            path="search"
            element={
              <Suspense fallback={<PageLoading />}>
                <SearchPage />
              </Suspense>
            }
          />
          <Route
            path="favorites"
            element={
              <Suspense fallback={<PageLoading />}>
                <FavoritesPage />
              </Suspense>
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
