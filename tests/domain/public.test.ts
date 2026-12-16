import type { PaginatedQueryReference } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { convexTest } from "convex-test";
import { describe, it, expect } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import { summaryFor, synchronize } from "../../convex/summaryProjection";
import { activateEmpty, seedFixture } from "../fixtures/public-catalog";
const modules = import.meta.glob("../../convex/**/*.ts");
const setup = async () => {
  const t = convexTest(schema, modules);
  await t.action(activateEmpty);
  return { t, ...(await t.run(seedFixture)) };
};
const p = api.products;
const firstPage = { paginationOpts: { numItems: 20, cursor: null } };
const paged = [
  p.listLatest,
  p.listOffers,
  p.listByCategory,
  p.searchByName,
] satisfies PaginatedQueryReference[];
describe("public catalog", () => {
  it("returns only public category and settings fields", async () => {
    const { t, categories } = await setup();
    expect(paged).toHaveLength(4);
    const list = await t.query(api.categories.listPublic, {});
    expect(list.map((c) => c.id)).toEqual(categories);
    expect(list.map((c) => c.sortOrder)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const slug of [
      "blocked",
      "inactive",
      "offers",
      "missing",
      "bad slug",
      "ـــ",
    ])
      expect(await t.query(api.categories.getBySlug, { slug })).toBeNull();
    expect(
      await t.query(api.categories.getBySlug, { slug: "perfumes" }),
    ).toEqual(list[0]);
    expect(await t.query(api.settings.getPublic, {})).toBeNull();
    await t.mutation(internal.catalog.saveSettings, {
      data: { bannerTitle: "fixture" },
    });
    expect(await t.query(api.settings.getPublic, {})).toEqual({
      bannerTitle: "fixture",
    });
  });
  it("projects card/detail allowlists and hides purchase links for zero stock", async () => {
    const { t, ids } = await setup();
    const [card] = await t.query(p.getByIds, { ids: [ids[0]] });
    expect(Object.keys(card).sort()).toEqual(
      [
        "id",
        "name",
        "slug",
        "price",
        "oldPrice",
        "available",
        "isOffer",
        "thumbnailUrl",
        "imageAlt",
      ].sort(),
    );
    expect(card.thumbnailUrl).toBe("https://fixture.invalid/thumb/0");
    const detail = await t.query(p.getBySlug, { slug: card.slug });
    expect(detail?.stock).toBe(0);
    expect(detail?.available).toBe(false);
    expect(detail).not.toHaveProperty("amazonUrl");
    expect(detail).not.toHaveProperty("jumiaUrl");
    expect(detail?.images).toHaveLength(2);
    expect(Object.keys(detail!.images[0]).sort()).toEqual(
      ["url", "alt", "isPrimary"].sort(),
    );
    expect(
      (await t.query(p.getBySlug, { slug: "fixture-1" }))?.amazonUrl,
    ).toContain("amazon.eg");
    await t.run(async ({ db }) => {
      await db.patch(ids[1], { amazonUrl: undefined, jumiaUrl: undefined });
      await synchronize(db, ids[1]);
    });
    expect(
      await t.query(p.getBySlug, { slug: "fixture-1" }),
    ).not.toHaveProperty("amazonUrl");
  });
  it("drops inaccessible records on every path during blocked reactivation", async () => {
    const { t, ids, categories } = await setup();
    // Hold just the category gate; the previously issued permits remain live.
    await t.run((ctx) => ctx.db.patch(categories[0], { syncCursor: null }));
    expect(await t.query(p.getBySlug, { slug: "fixture-0" })).toBeNull();
    expect(await t.query(p.listRelated, { id: ids[0] })).toEqual([]);
    expect(await t.query(p.getByIds, { ids })).toEqual([]);
    for (const page of [
      await t.query(p.listLatest, firstPage),
      await t.query(p.listByCategory, { ...firstPage, slug: "perfumes" }),
      await t.query(p.listOffers, firstPage),
      await t.query(p.searchByName, { ...firstPage, text: "شنطة" }),
    ])
      expect(page.page).toEqual([]);
    expect(
      await t.query(api.categories.getBySlug, { slug: "perfumes" }),
    ).toBeNull();
    await t.run((ctx) =>
      ctx.db.patch(categories[0], { syncCursor: undefined }),
    );
    expect((await t.query(p.listLatest, firstPage)).page).toHaveLength(8);
    for (const id of ids.slice(8))
      expect(await t.query(p.listRelated, { id })).toEqual([]);
  });
  it("counts rejected peers and the current product against the eight-row related window", async () => {
    const { t, ids, categories } = await setup();
    await t.run(async ({ db }) => {
      await db.patch(ids[8], { categoryId: categories[0] });
      await synchronize(db, ids[8]);
      for (const id of ids.slice(5, 8)) {
        const row = await summaryFor(db, id);
        await db.patch(row!._id, { price: 999 });
      }
    });
    // Row 10 is uncertified, 8 is self and 7 through 5 have stale digests.
    const related = async () =>
      (await t.query(p.listRelated, { id: ids[8] })).map((card) => card.id);
    expect(await related()).toEqual([ids[4], ids[3], ids[2]]);
    await t.run(({ db }) => synchronize(db, ids[7]));
    expect(await related()).toEqual([ids[7], ids[4], ids[3], ids[2]]);
  });
  it("continues through short and empty pages without losing or repeating visible rows", async () => {
    const { t, ids } = await setup();
    const found = [];
    let cursor: string | null = null;
    let empty = false;
    for (let i = 0; i < 20; i++) {
      const page: FunctionReturnType<typeof p.listLatest> = await t.query(
        p.listLatest,
        {
          paginationOpts: { cursor, numItems: 1 },
        },
      );
      found.push(...page.page.map((x) => x.id));
      empty ||= !page.isDone && !page.page.length;
      if (page.isDone) break;
      cursor = page.continueCursor;
    }
    expect(empty).toBe(true);
    expect(found).toEqual(ids.slice(0, 8).reverse());
    expect(
      (await t.query(p.listOffers, firstPage)).page.map((x) => x.id),
    ).toEqual([ids[6], ids[4], ids[2], ids[0]]);
    expect(
      (
        await t.query(p.listByCategory, { ...firstPage, slug: "perfumes" })
      ).page.map((x) => x.id),
    ).toEqual(found);
    expect(
      (await t.query(p.listRelated, { id: ids[7] })).map((x) => x.id),
    ).toEqual(ids.slice(3, 7).reverse());
    await t.mutation(internal.catalog.deleteProduct, { id: ids[3] });
    expect(
      (
        await t.query(p.getByIds, {
          ids: [ids[1], ids[3], ids[9], ids[0], ids[1]],
        })
      ).map((x) => x.id),
    ).toEqual([ids[1], ids[0]]);
    expect(await t.query(p.getBySlug, { slug: "fixture-3" })).toBeNull();
  });
  it("rejects out-of-budget requests and returns terminal empty pages for absent filters", async () => {
    const { t, ids } = await setup();
    for (const n of [0, -1, 1.5, 41])
      await expect(
        t.query(p.listLatest, {
          paginationOpts: { cursor: null, numItems: n },
        }),
      ).rejects.toThrow(/PAGE_SIZE/);
    await expect(
      t.query(p.getByIds, { ids: Array(21).fill(ids[0]) }),
    ).rejects.toThrow(/FAVORITES_LIMIT/);
    await expect(
      t.query(p.searchByName, { ...firstPage, text: "x".repeat(151) }),
    ).rejects.toThrow(/SEARCH_LENGTH/);
    await expect(
      t.query(p.searchByName, {
        ...firstPage,
        text: Array(17).fill("x").join(" "),
      }),
    ).rejects.toThrow(/SEARCH_TERMS/);
    for (const page of [
      await t.query(p.searchByName, { ...firstPage, text: " ـ " }),
      await t.query(p.listByCategory, { ...firstPage, slug: "missing" }),
    ]) {
      expect(page.page).toEqual([]);
      expect(page.isDone).toBe(true);
    }
  });
});
