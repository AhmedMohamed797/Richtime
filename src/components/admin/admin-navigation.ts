import {
  Layers,
  LayoutDashboard,
  Package,
  Plus,
  Settings,
  Tag,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type AdminDestination = {
  id: string;
  to: string;
  routePath?: string;
  index?: boolean;
  end: boolean;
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
    end: true,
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
    end: true,
    label: "المنتجات",
    title: "المنتجات",
    description:
      "قائمة المنتجات غير مربوطة بعد. لا يوجد عرض أو تعديل أو حذف من هذه الصفحة.",
    icon: Package,
  },
  {
    id: "new-product",
    to: "/admin/products/new",
    routePath: "products/new",
    end: true,
    label: "منتج جديد",
    title: "منتج جديد",
    description: "نموذج إضافة المنتج غير متاح. هذه الصفحة لا تحفظ أي منتج.",
    icon: Plus,
  },
  {
    id: "categories",
    to: "/admin/categories",
    routePath: "categories",
    end: true,
    label: "الأقسام",
    title: "الأقسام",
    description:
      "إدارة الأقسام غير متاحة بعد، ولا تُعرض سجلات أقسام من قاعدة البيانات.",
    icon: Layers,
  },
  {
    id: "offers",
    to: "/admin/offers",
    routePath: "offers",
    end: true,
    label: "العروض",
    title: "العروض",
    description:
      "إدارة العروض غير متاحة بعد. صفحة العروض في المتجر تبقى مستقلة.",
    icon: Tag,
  },
  {
    id: "inventory",
    to: "/admin/inventory",
    routePath: "inventory",
    end: true,
    label: "المخزون",
    title: "المخزون",
    description:
      "متابعة المخزون غير متاحة بعد. لا تُعرض كميات أو حالات نفاد فعلية.",
    icon: Warehouse,
  },
  {
    id: "settings",
    to: "/admin/settings",
    routePath: "settings",
    end: true,
    label: "الإعدادات",
    title: "الإعدادات",
    description:
      "إعدادات المتجر غير متاحة بعد. لا يُحفظ أي تغيير من هذه الصفحة.",
    icon: Settings,
  },
];

export function adminHref(basePath: string, to: string) {
  const base = basePath.replace(/\/$/, "");
  if (to === "/admin") return base;
  return `${base}${to.slice("/admin".length)}`;
}

export function currentAdminDestination(pathname: string, basePath: string) {
  const matches = adminNavItems.filter((item) => {
    const href = adminHref(basePath, item.to);
    return pathname === href;
  });
  return matches[0];
}
