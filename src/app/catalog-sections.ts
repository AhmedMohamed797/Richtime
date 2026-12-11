import {
  Blocks,
  BriefcaseBusiness,
  ShoppingBag,
  Gift,
  NotebookPen,
  SprayCan,
  Tag,
} from "lucide-react";

import { categoryIconIds, initialCategories } from "../../shared/categories";
import type { LucideIcon } from "lucide-react";

const icons = {
  perfume: SprayCan,
  toys: Blocks,
  stationery: NotebookPen,
  gift: Gift,
  briefcase: BriefcaseBusiness,
  "shopping-bag": ShoppingBag,
} satisfies Record<(typeof categoryIconIds)[number], LucideIcon>;
export const categories = initialCategories.map(({ slug, name, icon }) => ({
  slug,
  label: name,
  icon: icons[icon],
}));

export const catalogSections = [
  { path: "/offers", label: "عروض", icon: Tag, featured: true },
  ...categories.map(({ slug, label, icon }) => ({
    path: `/categories/${slug}`,
    label,
    icon,
    featured: false,
  })),
];
