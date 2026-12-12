import { Heart, Package, Search, Tag } from "lucide-react";
import { BrowserRouter, Route, Routes } from "react-router";

import { PublicLayout } from "@/components/layout/public-layout";
import { HomePage } from "@/pages/home-page";
import {
  CategoryPage,
  NotFoundPage,
  PlaceholderPage,
} from "@/pages/placeholder-pages";
import { AdminLoginPage } from "@/pages/admin-login-page";
import { AdminPage } from "@/pages/admin-page";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="admin/login" element={<AdminLoginPage />} />
        <Route path="admin" element={<AdminPage />} />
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
      </Routes>
    </BrowserRouter>
  );
}
