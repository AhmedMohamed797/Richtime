import type { MutationCtx } from "../../convex/_generated/server";
import { initialCategories } from "../../shared/categories";
import { normalizeName } from "../../convex/validation";

export async function seedFixture(ctx: MutationCtx) {
  const categories = [];
  for (const [sortOrder, c] of initialCategories.entries()) {
    categories.push(
      await ctx.db.insert("categories", {
        ...c,
        sortOrder,
        isActive: true,
        updatedAt: 1,
      }),
    );
  }
  const hidden = await ctx.db.insert("categories", {
    name: "Inactive",
    slug: "inactive",
    isActive: false,
    sortOrder: 7,
    updatedAt: 1,
  });
  const blocked = await ctx.db.insert("categories", {
    name: "Blocked",
    slug: "blocked",
    isActive: true,
    syncCursor: null,
    sortOrder: 8,
    updatedAt: 1,
  });
  const names = [
    "ألعاب أطفال",
    "برفان رجالي",
    "شنطة حريمي",
    "إكسسوارات",
    "قلم أزرق",
    "شنطة Adidas",
    "قلم 2026",
    "المستحضراتالتجميليةالطويلةجدا",
  ];
  const ids = [];
  for (const [n, name] of [
    ...names,
    "شنطة سرية",
    "شنطة محجوبة",
    "شنطة مسودة",
    "شنطة غيرمنشورة",
  ].entries()) {
    const images = [
      {
        publicId: "fixture/" + n,
        secureUrl: "https://fixture.invalid/" + n,
        width: 16,
        height: 16,
        sortOrder: 0,
        isPrimary: true,
        thumbnailUrl: "https://fixture.invalid/thumb/" + n,
        alt: "fixture",
      },
    ];
    images.push({
      ...images[0],
      publicId: "fixture/extra/" + n,
      secureUrl: "https://fixture.invalid/extra/" + n,
      isPrimary: false,
      sortOrder: 1,
    });
    ids.push(
      await ctx.db.insert("products", {
        name,
        normalizedName: normalizeName(name),
        slug: "fixture-" + n,
        description: "fixture detail",
        categoryId: n === 8 ? hidden : n === 9 ? blocked : categories[0],
        price: 100,
        oldPrice: 125,
        stock: n === 0 ? 0 : 1,
        colors: ["fixture"],
        images,
        isOffer: n % 2 === 0 || n > 7,
        isActive: n !== 10,
        isPublished: n !== 11,
        createdAt: n,
        updatedAt: n,
        amazonUrl: "https://amazon.eg/test",
        jumiaUrl: "https://jumia.com.eg/test",
      }),
    );
  }
  return { ids, categories, names };
}
