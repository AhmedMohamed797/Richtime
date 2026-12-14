import {
  Layers,
  LayoutDashboard,
  Package,
  Plus,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type AdminDestination = {
  id: string;
  to: string;
  routePath?: string;
  index?: boolean;
  label: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

export const adminNavItems: AdminDestination[] = [
  {
    id: "overview",
    to: "/admin",
    index: true,
    label: "نظرة عامة",
    title: "نظرة عامة",
    description:
      "مواضع المؤشرات والإجراءات جاهزة للربط لاحقًا. لا تُعرض أرقام كتالوج في هذه المرحلة.",
    icon: LayoutDashboard,
  },
  {
    id: "products",
    to: "/admin/products",
    routePath: "products",
    label: "المنتجات",
    title: "المنتجات",
    description: "قائمة المنتجات وإدارة حالة النشر والمخزون والعروض.",
    icon: Package,
  },
  {
    id: "new-product",
    to: "/admin/products/new",
    routePath: "products/new",
    label: "منتج جديد",
    title: "منتج جديد",
    description: "إنشاء منتج جديد ببياناته وأسعاره وصوره ثم نشره.",
    icon: Plus,
  },
  {
    id: "categories",
    to: "/admin/categories",
    routePath: "categories",
    label: "الأقسام",
    title: "الأقسام",
    description:
      "إدارة الأقسام الحقيقية الستة، ترتيبها وإخفاؤها وتعديل بياناتها.",
    icon: Layers,
  },
  {
    id: "settings",
    to: "/admin/settings",
    routePath: "settings",
    label: "الإعدادات",
    title: "الإعدادات",
    description: "عناوين التواصل والبنر والروابط الاجتماعية الظاهرة في الموقع.",
    icon: Settings,
  },
];

export function adminHref(basePath: string, to: string) {
  const base = basePath.replace(/\/$/, "");
  if (to === "/admin") return base;
  return `${base}${to.slice("/admin".length)}`;
}

export function currentAdminDestination(pathname: string, basePath: string) {
  const matches = adminNavItems
    .map((item) => ({ item, href: adminHref(basePath, item.to) }))
    .filter(({ item, href }) =>
      item.index
        ? pathname === href
        : pathname === href || pathname.startsWith(href + "/"),
    )
    .sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.item;
}
