// Copied only into the disposable integration backend.
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { activateEmpty, seedFixture } from "../tests/fixtures/public-catalog";

export const empty = internalQuery({
  args: {},
  handler: async ({ db }) =>
    (
      await Promise.all(
        Object.keys(schema.tables).map((table) => db.query(table).first()),
      )
    ).every((row) => row === null),
});
export const seed = internalMutation({ args: {}, handler: seedFixture });
export const check = internalAction({
  args: {},
  handler: async (ctx) => {
    await activateEmpty(ctx);
    await ctx.runMutation(internal.probe.seed, {});
    const observations = [],
      checks = [];
    const search = async (text, extra = {}) =>
      (
        await ctx.runQuery(api.products.searchByName, {
          text,
          paginationOpts: { numItems: 20, cursor: null },
          ...extra,
        })
      ).page.map((p) => p.name);
    for (const [term, expected] of [
      ["العاب", ["ألعاب أطفال"]],
      ["أَلْعَاب", ["ألعاب أطفال"]],
      ["الـعاب", ["ألعاب أطفال"]],
      ["العاب   اطفال", ["ألعاب أطفال"]],
      ["اطف", ["ألعاب أطفال"]],
      ["اكسس", ["إكسسوارات"]],
      ["شنطة ADIDAS", ["شنطة Adidas", "شنطة حريمي"]],
      ["adidas", ["شنطة Adidas"]],
      ["2026", ["قلم 2026"]],
      ["رجا", ["برفان رجالي"]],
      ["حريمي", ["شنطة حريمي"]],
      ["أزرق", ["قلم أزرق"]],
      ["", []],
      ["غيرموجود", []],
      ["سرية", []],
      ["محجوبة", []],
      ["مسودة", []],
      ["غيرمنشورة", []],
    ]) {
      const found = await search(term);
      observations.push({ term, found });
      checks.push(JSON.stringify(found) === JSON.stringify(expected));
    }
    for (const term of ["المستحضراتالتجميليةالطويلةجدا", "المستحضرات"]) {
      const found = await search(term);
      observations.push({ term, found });
      checks.push(found.length === 0);
    }
    checks.push(
      (await search("ألعاب", { categorySlug: "gifts" })).length === 0,
    );
    const searchNames = [];
    let searchCursor = null;
    let searchDone = false;
    for (let i = 0; i < 12; i++) {
      const page = await ctx.runQuery(api.products.searchByName, {
        text: "شنطة",
        paginationOpts: { numItems: 1, cursor: searchCursor },
      });
      searchNames.push(...page.page.map((row) => row.name));
      if ((searchDone = page.isDone)) break;
      searchCursor = page.continueCursor;
    }
    checks.push(
      searchDone,
      JSON.stringify(searchNames.sort()) ===
        JSON.stringify(["شنطة Adidas", "شنطة حريمي"].sort()),
    );
    const ids = new Set();
    let cursor = null;
    let empty = false;
    let listingDone = false;
    for (let i = 0; i < 20; i++) {
      const page = await ctx.runQuery(api.products.listLatest, {
        paginationOpts: { numItems: 1, cursor },
      });
      if (!page.isDone && !page.page.length) empty = true;
      for (const row of page.page) {
        checks.push(!ids.has(row.id));
        ids.add(row.id);
      }
      if ((listingDone = page.isDone)) break;
      cursor = page.continueCursor;
    }
    checks.push(ids.size === 8, empty, listingDone);
    let rejected = false;
    try {
      await ctx.runQuery(api.products.listLatest, {
        paginationOpts: { numItems: 1, cursor: "not-a-cursor" },
      });
    } catch {
      rejected = true;
    }
    checks.push(
      rejected,
      (await ctx.runQuery(api.settings.getPublic, {})) === null,
    );
    let malformedRejected = false;
    try {
      await ctx.runQuery(api.products.getByIds, { ids: ["not-an-id"] });
    } catch {
      malformedRejected = true;
    }
    checks.push(malformedRejected);
    return {
      passed: checks.every(Boolean),
      checks: checks.length,
      observations,
    };
  },
});
