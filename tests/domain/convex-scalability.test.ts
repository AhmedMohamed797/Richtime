import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import type { MutationCtx } from "../../convex/_generated/server";
import { convexTest } from "convex-test";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema";
import { synchronize } from "../../convex/summaryProjection";

const modules = import.meta.glob("../../convex/**/*.ts");
const N = 5_000;
const CATS = 6;
const IMG = 3; // 15,000 image references across products
const PAGE = 20;

function img(n: number) {
  return {
    publicId: `fix/${n}`,
    secureUrl: `https://fix.invalid/${n}`,
    width: 800,
    height: 600,
    isPrimary: n % IMG === 0,
    sortOrder: n % IMG,
  };
}

async function seed(t: ReturnType<typeof convexTest>) {
  const catIds: Id<"categories">[] = await t.run(async ({ db }) => {
    const ids: Id<"categories">[] = [];
    for (let c = 0; c < CATS; c++) {
      ids.push(
        await db.insert("categories", {
          name: `Cat ${c}`,
          slug: `cat-${c}`,
          isActive: c !== 1,
          sortOrder: c,
          updatedAt: 1,
        }),
      );
    }
    await db.insert("siteSettings", {
      key: "site",
      bannerTitle: "S",
      updatedAt: 1,
    });
    await db.insert("catalogReadState", { stage: "compact" });
    return ids;
  });
  for (let b = 0; b < 10; b++) {
    await t.run(async ({ db }) => {
      for (let p = b * 500; p < (b + 1) * 500 && p < N; p++) {
        const cid = catIds[p % CATS];
        const images = Array.from({ length: IMG }, (_, i) => img(p * IMG + i));
        const stock = p % 2 === 0 ? 1 : 0;
        const pid = await db.insert("products", {
          categoryId: cid,
          name: `Product ${p}`,
          description: `Fictional product ${p}`,
          price: 100 + p,
          stock,
          colors: [],
          images,
          isActive: true,
          isOffer: p % 5 === 0,
          normalizedName: `product ${p}`,
          slug: `product-${p}`,
          isPublished: true,
          createdAt: p,
          updatedAt: 1,
        });
        await synchronize(db, pid);
      }
    });
  }
  return { catIds };
}

afterEach(() => vi.unstubAllEnvs());
it("profiles isolated catalog transactions", async () => {
  const t = convexTest({ schema, modules, transactionLimits: true });
  const { catIds } = await seed(t);
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-admin");
  const userId = await t.run(({ db }) =>
    db.insert("users", { googleId: "synthetic-admin", emailVerified: true }),
  );
  t.registerComponent("auth", defineSchema({}), {
    "./_generated/server.ts": async () => ({}),
    "./public.ts": async () => ({
      getSession: queryGeneric({
        args: { sessionId: v.string() },
        handler: (_, a) => (a.sessionId === "owner" ? { userId } : null),
      }),
    }),
  });
  const admin = t.withIdentity({ subject: "owner" });
  const id = await t.run(
    async ({ db }) => (await db.query("products").first())!._id,
  );
  const measure = async <T>(
    label: string,
    fn: (ctx: MutationCtx) => Promise<T>,
    owner = false,
  ) =>
    (owner ? admin : t).run(async (ctx) => {
      const start = performance.now();
      const value = await fn(ctx);
      const ms = performance.now() - start;
      const m = await ctx.meta.getTransactionMetrics();
      console.log(
        label,
        m.documentsRead.used,
        m.documentsWritten.used,
        m.bytesRead.used,
        m.bytesWritten.used,
        ms.toFixed(1),
        Buffer.byteLength(JSON.stringify(value)),
      );
      return value;
    });
  const p = api.products;
  const opts = { paginationOpts: { cursor: null, numItems: PAGE } };
  await measure("categories", (c) => c.runQuery(api.categories.listPublic, {}));
  const first = await measure("latest", (c) => c.runQuery(p.listLatest, opts));
  const second = await measure("next", (c) =>
    c.runQuery(p.listLatest, {
      paginationOpts: { cursor: first.continueCursor, numItems: PAGE },
    }),
  );
  const offers = await measure("offers", (c) => c.runQuery(p.listOffers, opts));
  const category = await measure("category", (c) =>
    c.runQuery(p.listByCategory, { slug: "cat-0", ...opts }),
  );
  const hidden = await measure("hidden", (c) =>
    c.runQuery(p.listByCategory, { slug: "cat-1", ...opts }),
  );
  await measure("details", (c) =>
    c.runQuery(p.getBySlug, { slug: "product-0" }),
  );
  const related = await measure("related", (c) =>
    c.runQuery(p.listRelated, { id }),
  );
  await measure("favorite", (c) => c.runQuery(p.getByIds, { ids: [id] }));
  const search = (text: string) =>
    measure(text, (c) => c.runQuery(p.searchByName, { text, ...opts }));
  const match = await search("product");
  expect((await search("zzznomatch")).page).toHaveLength(0);
  expect(hidden.page).toHaveLength(0);
  console.log(
    "sizes",
    first.page.length,
    second.page.length,
    offers.page.length,
    category.page.length,
    match.page.length,
    related.length,
  );
  expect(first.isDone).toBe(false);
  const cards = [...first.page, ...second.page];
  expect(second.page.length).toBeGreaterThan(0);
  expect(new Set(cards.map((x) => x.id)).size).toBe(cards.length);
  expect(cards.every((x) => Number(x.slug.split("-")[1]) % CATS !== 1)).toBe(
    true,
  );
  expect((await search("4998")).page).toHaveLength(1);
  await measure("favorites20", (c) =>
    c.runQuery(p.getByIds, { ids: cards.slice(0, 20).map((x) => x.id) }),
  );
  expect(related.length).toBeGreaterThan(0);
  const listing = await measure(
    "admin",
    (c) => c.runQuery(p.listAdmin, opts),
    true,
  );
  expect(listing.page).toHaveLength(PAGE);
  const maintenance = internal.catalogMaintenance;
  await measure("begin", (c) =>
    c.runMutation(maintenance.rebuildStatsBegin, {}),
  );
  for (let i = 0; i < 85; i++) {
    const step = (c: MutationCtx) =>
      c.runMutation(maintenance.rebuildStatsStep, { limit: 64 });
    const result = i === 0 ? await measure("step", step) : await t.run(step);
    if (result.status !== "running") {
      console.log("steps", i + 1, result.status);
      break;
    }
  }
  const dash = () =>
    measure("dashboard", (c) => c.runQuery(p.dashboardMetrics, {}), true);
  expect(await dash()).toMatchObject({
    metrics: {
      totalProducts: N,
      publishedProducts: N,
      outOfStockProducts: 2500,
      activeOffers: 834,
    },
  });
  const draft = await measure(
    "create",
    (c) =>
      c.runMutation(p.createAdmin, {
        data: {
          categoryId: catIds[0],
          name: "Synthetic draft",
          description: "",
          price: 123,
          stock: 1,
          colors: [],
          isOffer: false,
        },
      }),
    true,
  );
  const version = () =>
    t.run(async ({ db }) => (await db.get("products", draft))!.updatedAt);
  const before = await version();
  await measure(
    "edit",
    (c) =>
      c.runMutation(p.updateCommerceAdmin, {
        id: draft,
        expectedUpdatedAt: before,
        stock: 0,
      }),
    true,
  );
  const after = await version();
  await measure(
    "delete",
    (c) =>
      c.runMutation(p.deleteAdmin, { id: draft, expectedUpdatedAt: after }),
    true,
  );
  await measure("stock", (c) =>
    c.runMutation(internal.catalog.saveProduct, {
      id,
      data: {
        categoryId: catIds[0],
        name: "Product 0",
        description: "Fictional product 0",
        price: 100,
        stock: 0,
        colors: [],
        images: [img(0), img(1), img(2)],
        isActive: true,
        isOffer: true,
      },
    }),
  );
  expect(await dash()).toMatchObject({ metrics: { outOfStockProducts: 2501 } });
  await t.mutation(maintenance.verifyStatsBegin, {});
  for (let i = 0; i < 85; i++) {
    const result =
      i === 0
        ? await measure("verify", (c) =>
            c.runMutation(maintenance.verifyStatsStep, { limit: 64 }),
          )
        : await t.mutation(maintenance.verifyStatsStep, { limit: 64 });
    if (result.status !== "running") {
      expect(result.status).toBe("verified");
      return;
    }
  }
  throw Error("verification did not finish");
}, 180000);
