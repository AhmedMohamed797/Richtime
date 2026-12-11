import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../../convex/schema";
import { internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  marketplace,
  normalizeName,
  normalizeProduct,
  slugBase,
} from "../../convex/validation";
import { publiclyVisible } from "../../convex/catalog";

const modules = import.meta.glob("../../convex/**/*.ts");
const ops = internal.catalog;
const category = { name: "قسم تجريبي", isActive: true, sortOrder: 0 };
const image = {
  publicId: "fixture/a",
  secureUrl: "https://fixture.invalid/a",
  width: 10,
  height: 20,
  isPrimary: true,
  sortOrder: 0,
};
const product = (categoryId: Id<"categories">) => ({
  categoryId,
  name: "  أَلْعَاب  Mini ",
  description: "fixture",
  price: 20,
  stock: 0,
  colors: [" أزرق ", "أزرق"],
  images: [image],
  isActive: true,
  isOffer: false,
});
const sample = product("fixture" as Id<"categories">);
describe("input rules", () => {
  it("preserves display lettering and normalizes Arabic and English search keys", () => {
    const p = normalizeProduct(sample);
    expect(p.name).toBe("أَلْعَاب  Mini");
    expect(p.normalizedName).toBe("العاب mini");
    expect(p.colors).toEqual(["أزرق"]);
    expect(normalizeName("  إِكْـسِسْوارات   ABC  ")).toBe("اكسسوارات abc");
    expect(normalizeName("هدية فتى")).toBe("هدية فتى");
    expect(slugBase("آلات Mini")).toBe("الات-mini");
  });
  it.each([
    { name: " ا " },
    { name: "س".repeat(151) },
    { description: "x".repeat(5001) },
    { price: -1 },
    { price: 1.5 },
    { stock: Number.MAX_SAFE_INTEGER + 1 },
    { stock: -1 },
    { oldPrice: 20 },
    { colors: [" "] },
    { images: [image, image] },
    {
      images: [
        image,
        { ...image, publicId: "b", secureUrl: "https://fixture.invalid/b" },
      ],
    },
    { images: [{ ...image, width: 0 }] },
    { images: [{ ...image, sortOrder: -1 }] },
    { images: [{ ...image, secureUrl: "http://fixture.invalid/a" }] },
    { images: Array(7).fill(image) },
  ])("rejects invalid product field %o", (patch) => {
    expect(() => normalizeProduct({ ...sample, ...patch })).toThrow();
  });
  it("sorts images stably and permits a thumbnail", () => {
    const second = {
      ...image,
      publicId: "b",
      secureUrl: "https://fixture.invalid/b",
      thumbnailUrl: "https://fixture.invalid/thumb",
      isPrimary: false,
    };
    expect(
      normalizeProduct({ ...sample, images: [second, image] }).images.map(
        (i) => i.publicId,
      ),
    ).toEqual(["b", image.publicId]);
  });
  it.each([
    "https://amazon.com.attacker.example/a",
    "https://amazon.eg.attacker.example",
    "https://user:pass@amazon.eg",
    "javascript:alert(1)",
    "data:text/plain,a",
    "file:///tmp/a",
    "http://amazon.eg",
    "https://short.invalid/",
    "https://jumia.com.eg",
  ])("rejects marketplace %s", (url) =>
    expect(() => marketplace(url, "amazon")).toThrow(),
  );
  it("keeps affiliate parameters and handles blanks", () => {
    for (const [kind, host] of [
      ["amazon", "www.amazon.eg"],
      ["jumia", "jumia.com.eg"],
    ] as const) {
      const url = "https://" + host + "/p?tag=test&x=%2F";
      expect(marketplace(url, kind)).toBe(url);
      expect(marketplace("  ", kind)).toBeUndefined();
    }
  });
});
describe("transactional catalog", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const setup = async () => {
    const t = convexTest(schema, modules);
    const id = await t.mutation(ops.saveCategory, { data: category });
    return { t, id };
  };
  it("enforces category identity, stable product slugs and deletion integrity", async () => {
    const { t, id } = await setup();
    await expect(
      t.mutation(ops.saveCategory, { data: category }),
    ).rejects.toThrow(/SLUG_TAKEN/);
    await expect(
      t.mutation(ops.saveCategory, { slug: "Offers", data: category }),
    ).rejects.toThrow(/RESERVED_SLUG/);
    const data = product(id);
    const a = await t.mutation(ops.saveProduct, { data });
    const b = await t.mutation(ops.saveProduct, { data });
    await t.mutation(ops.saveProduct, {
      id: a,
      data: { ...data, name: "اسم جديد", isActive: false, images: [] },
    });
    await t.mutation(ops.saveCategory, {
      id,
      data: { ...category, name: "اسم مختلف" },
    });
    await t.run(async (ctx) => {
      expect((await ctx.db.get(id))?.slug).toBe(slugBase(category.name));
      expect((await ctx.db.get(a))?.slug).toBe("العاب-mini");
      expect((await ctx.db.get(b))?.slug).toBe("العاب-mini-2");
    });
    await expect(
      t.mutation(ops.saveProduct, { id: a, slug: "العاب-mini-2", data }),
    ).rejects.toThrow(/SLUG_TAKEN/);
    await expect(t.mutation(ops.deleteCategory, { id })).rejects.toThrow(
      /CATEGORY_REFERENCED/,
    );
  });
  it("rejects incomplete publication and missing references; invalid edits roll back", async () => {
    const { t, id } = await setup();
    const data = product(id);
    const draft = await t.mutation(ops.saveProduct, {
      data: { ...data, isActive: false, images: [], description: "" },
    });
    for (const patch of [
      { images: [] },
      { images: [{ ...image, isPrimary: false }] },
      { description: " " },
    ])
      await expect(
        t.mutation(ops.saveProduct, { id: draft, data: { ...data, ...patch } }),
      ).rejects.toThrow(/INCOMPLETE_PRODUCT/);
    await t.run(async (ctx) => {
      expect((await ctx.db.get(draft))?.isActive).toBe(false);
    });
    await expect(t.mutation(ops.deleteCategory, { id })).rejects.toThrow(
      /CATEGORY_REFERENCED/,
    );
    const gone = await t.mutation(ops.saveCategory, {
      slug: "unused",
      data: category,
    });
    await t.mutation(ops.deleteCategory, { id: gone });
    await expect(
      t.mutation(ops.saveProduct, { data: { ...data, categoryId: gone } }),
    ).rejects.toThrow(/NOT_FOUND/);
  });
  it("fails closed during batches, reversal and recovery, including invalid legacy rows", async () => {
    const { t, id } = await setup();
    const data = product(id);
    const a = await t.mutation(ops.saveProduct, { data });
    for (let n = 0; n < 18; n++)
      await t.mutation(ops.saveProduct, { slug: "item-" + n, data });
    const draft = await t.mutation(ops.saveProduct, {
      data: { ...data, isActive: false },
    });
    const bad = await t.mutation(ops.saveProduct, { data });
    await t.run((ctx) => ctx.db.patch(bad, { price: -1 }));
    const visible = (key: typeof a) =>
      t.run(async (ctx) => publiclyVisible(ctx, (await ctx.db.get(key))!));
    expect(await visible(a)).toBe(true);
    expect(await visible(bad)).toBe(false);
    await t.mutation(ops.saveCategory, {
      id,
      data: { ...category, isActive: false },
    });
    expect(await visible(a)).toBe(false);
    await t.mutation(ops.syncCategory, { id });
    expect(await visible(a)).toBe(false);
    await t.mutation(ops.saveCategory, { id, data: category });
    await t.mutation(ops.syncCategory, { id });
    expect(await visible(a)).toBe(false);
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    expect(await visible(a)).toBe(true);
    expect(await visible(draft)).toBe(false);
    expect(await visible(bad)).toBe(false);
    await t.run(async (ctx) => {
      expect((await ctx.db.get(bad))?.isPublished).toBe(false);
    });
  });
  it("finishes deactivation and safely handles product moves during synchronization", async () => {
    const { t, id } = await setup();
    const other = await t.mutation(ops.saveCategory, {
      slug: "other",
      data: category,
    });
    const data = product(id);
    const old = await t.mutation(ops.saveProduct, { data });
    const moved = await t.mutation(ops.saveProduct, { data });
    await t.mutation(ops.saveCategory, {
      id,
      data: { ...category, isActive: false },
    });
    await t.mutation(ops.saveProduct, {
      id: moved,
      data: { ...data, categoryId: other },
    });
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    await t.run(async (ctx) => {
      expect((await ctx.db.get(old))?.isPublished).toBe(false);
      expect(await publiclyVisible(ctx, (await ctx.db.get(moved))!)).toBe(true);
    });
    await t.mutation(ops.saveCategory, { id, data: category });
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
    await t.run(async (ctx) => {
      const p = (await ctx.db.get(old))!;
      expect(await publiclyVisible(ctx, p)).toBe(true);
      await ctx.db.delete(id);
      expect(await publiclyVisible(ctx, p)).toBe(false);
    });
  });
  it("keeps a single settings row and rejects invalid replacements", async () => {
    const { t } = await setup();
    const key = await t.mutation(ops.saveSettings, { data: {} });
    expect(
      await t.mutation(ops.saveSettings, { data: { bannerTitle: "fixture" } }),
    ).toBe(key);
    for (const data of [
      { email: "broken" },
      { phone: "call-me" },
      { socialLinks: [{ label: "x", url: "javascript:a" }] },
    ])
      await expect(t.mutation(ops.saveSettings, { data })).rejects.toThrow();
    await t.run(async (ctx) => {
      expect((await ctx.db.get(key))?.bannerTitle).toBe("fixture");
    });
  });
});
