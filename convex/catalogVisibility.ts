import type { Doc } from "./_generated/dataModel";

export function isVisibleCategory(
  category: Pick<Doc<"categories">, "isActive" | "syncCursor" | "slug"> | null,
): boolean {
  return Boolean(
    category?.isActive &&
    category.syncCursor === undefined &&
    category.slug !== "offers",
  );
}
