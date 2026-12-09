import { Blocks, Gift, NotebookPen, SprayCan, Tag } from "lucide-react";

export const categories = [
  { slug: "perfumes", label: "برفانات", icon: SprayCan },
  { slug: "toys", label: "ألعاب أطفال", icon: Blocks },
  { slug: "stationery", label: "أدوات مكتبية", icon: NotebookPen },
  { slug: "gifts", label: "هدايا", icon: Gift },
] as const;

export const catalogSections = [
  { path: "/offers", label: "عروض", icon: Tag, featured: true },
  ...categories.map(({ slug, label, icon }) => ({
    path: `/categories/${slug}`,
    label,
    icon,
    featured: false,
  })),
];
