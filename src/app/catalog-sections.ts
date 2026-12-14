import {
  Blocks,
  BriefcaseBusiness,
  Folder,
  ShoppingBag,
  Gift,
  NotebookPen,
  SprayCan,
  Tag,
} from "lucide-react";

import type { categoryIconIds } from "../../shared/categories";
import type { LucideIcon } from "lucide-react";

const icons = {
  perfume: SprayCan,
  toys: Blocks,
  stationery: NotebookPen,
  gift: Gift,
  briefcase: BriefcaseBusiness,
  "shopping-bag": ShoppingBag,
} satisfies Record<(typeof categoryIconIds)[number], LucideIcon>;

export type PublicCategories = readonly {
  slug: string;
  name: string;
  icon?: keyof typeof icons;
}[];

export function categoryIcon(icon?: keyof typeof icons) {
  return icon ? icons[icon] : Folder;
}

export function catalogSections(categories: PublicCategories) {
  return [
    { path: "/offers", label: "عروض", icon: Tag, featured: true },
    ...categories.map(({ slug, name, icon }) => ({
      path: `/categories/${slug}`,
      label: name,
      icon: categoryIcon(icon),
      featured: false,
    })),
  ];
}
