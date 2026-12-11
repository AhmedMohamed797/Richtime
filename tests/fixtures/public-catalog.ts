import { internal } from "../../convex/_generated/api";
import type { ActionCtx, MutationCtx } from "../../convex/_generated/server";
import { synchronize } from "../../convex/summaryProjection";
import { initialCategories } from "../../shared/categories";
import { normalizeName } from "../../convex/validation";

export async function activateEmpty(ctx: ActionCtx): Promise<void> {
  const maintenance = internal.catalogMaintenance;
  const initial = await ctx.runQuery(maintenance.status, {});
  if (initial.mode !== "closed" || initial.stage !== "missing")
    throw Error("Expected a fresh, closed catalog");
  let state = await ctx.runMutation(maintenance.begin, {
    operation: "rebuild",
  });
  for (let i = 0; i < 12 && state.stage !== "ready"; i++) {
    if (state.stage === "failed") break;
    state = await ctx.runMutation(maintenance.step, {});
  }
  if (state.stage !== "ready" || state.counts?.products !== 0)
    throw Error(`Empty compact fixture did not verify: ${state.stage}`);
  await ctx.runMutation(maintenance.activate, {});
  if ((await ctx.runQuery(maintenance.status, {})).mode !== "compact")
    throw Error("Fixture must exercise compact reads, not canonical rollback");
}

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
    // Keep the inconsistent legacy flags and held parent gate as test inputs.
    // The projection still goes through the real synchronizer in this transaction.
    const id = await ctx.db.insert("products", {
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
    });
    await synchronize(ctx.db, id);
    ids.push(id);
  }
  return { ids, categories, names };
}
