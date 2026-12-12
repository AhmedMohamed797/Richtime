export const categoryIconIds = [
  "perfume",
  "toys",
  "stationery",
  "gift",
  "briefcase",
  "shopping-bag",
] as const;

export const initialCategories = [
  { slug: "perfumes", name: "برفانات", icon: "perfume" },
  { slug: "toys", name: "ألعاب أطفال", icon: "toys" },
  { slug: "stationery", name: "أدوات مكتبية", icon: "stationery" },
  { slug: "gifts", name: "هدايا", icon: "gift" },
  { slug: "mens-bags", name: "شنط رجالي", icon: "briefcase" },
  { slug: "womens-bags", name: "شنط حريمي", icon: "shopping-bag" },
] as const satisfies readonly {
  slug: string;
  name: string;
  icon: (typeof categoryIconIds)[number];
}[];

export function missingApprovedCategorySeeds(existingSlugs: Iterable<string>) {
  const existing = new Set(existingSlugs);
  return initialCategories.filter((category) => !existing.has(category.slug));
}
