import type { Infer } from "convex/values";
import { convexTest, type TestConvex } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import type { productSummary } from "../../convex/publicRead";
import schema from "../../convex/schema";
import {
  grantFor,
  summaryFor,
  synchronize,
} from "../../convex/summaryProjection";
import { activateEmpty } from "../fixtures/public-catalog";

const modules = import.meta.glob("../../convex/**/*.ts");
const writes = internal.catalog;
const reads = api.products;
const first = { paginationOpts: { cursor: null, numItems: 20 } };
const category = { name: "Fixture category", isActive: true, sortOrder: 0 };
type Card = Infer<typeof productSummary>;
type Harness = TestConvex<typeof schema>;

async function setup() {
  const t = convexTest(schema, modules);
  await t.action(activateEmpty);
  const left = await t.mutation(writes.saveCategory, {
    slug: "left",
    data: category,
  });
  const right = await t.mutation(writes.saveCategory, {
    slug: "right",
    data: category,
  });
  async function create(name: string, price: number) {
    const thumbnailUrl = `https://fixture.invalid/${name}/thumb`;
    const data = {
      categoryId: left,
      name,
      price,
      stock: 3,
      description: "Private fixture detail",
      colors: ["blue"],
      isOffer: true,
      isActive: true,
      images: [
        {
          publicId: `private/${name}`,
          secureUrl: `https://fixture.invalid/${name}/full`,
          thumbnailUrl,
          width: 20,
          height: 30,
          sortOrder: 0,
          isPrimary: true,
          alt: name,
        },
      ],
    };
    const id = await t.mutation(writes.saveProduct, { slug: name, data });
    const card: Card = {
      id,
      name,
      slug: name,
      price,
      available: true,
      isOffer: true,
      thumbnailUrl,
      imageAlt: name,
    };
    return { id, data, card };
  }
  const target = await create("targetfixture", 140);
  const peer = await create("peerfixture", 310);
  return { t, left, right, target, peer };
}

// Compare complete public DTOs to the fixture inputs, including an unaffected
// peer. Returning no records, leaking a thumbnail, or returning a clone twice fails.
async function expectCards(
  f: Awaited<ReturnType<typeof setup>>,
  target: Card | null,
  scope = "left",
) {
  const { t, peer } = f;
  const all = target ? [peer.card, target] : [peer.card];
  for (const path of [reads.listLatest, reads.listOffers])
    expect((await t.query(path, first)).page).toEqual(all);
  for (const slug of ["left", "right"]) {
    const inScope = target && scope === slug ? [target] : [];
    expect(
      (await t.query(reads.listByCategory, { slug, ...first })).page,
    ).toEqual([...(slug === "left" ? [peer.card] : []), ...inScope]);
    expect(
      (
        await t.query(reads.searchByName, {
          text: f.target.data.name,
          categorySlug: slug,
          ...first,
        })
      ).page,
    ).toEqual(inScope);
  }
  expect(
    (await t.query(reads.searchByName, { text: f.target.data.name, ...first }))
      .page,
  ).toEqual(target ? [target] : []);
  expect(
    await t.query(reads.getByIds, { ids: [f.target.id, peer.id, f.target.id] }),
  ).toEqual([...(target ? [target] : []), peer.card]);
  expect(await t.query(reads.listRelated, { id: peer.id })).toEqual(
    target && scope === "left" ? [target] : [],
  );
  expect(await t.query(reads.listRelated, { id: f.target.id })).toEqual(
    target && scope === "left" ? [peer.card] : [],
  );
}

async function bound(t: Harness, id: Id<"products">) {
  const [s, g] = await t.run(({ db }) =>
    Promise.all([summaryFor(db, id), grantFor(db, id)]),
  );
  if (!s || !g)
    throw Error("Fixture product did not receive a summary and permit");
  expect([s.productId, g.productId, g.summaryId, s.grantId]).toEqual([
    id,
    id,
    s._id,
    g._id,
  ]);
  return { s, g };
}

function summaryBody({ _id, _creationTime, ...body }: Doc<"productSummaries">) {
  if (!_id || !Number.isFinite(_creationTime) || !body.grantId)
    throw Error("Expected a committed, certified fixture snapshot");
  return body;
}

describe("integrated compact publication boundary", () => {
  it.each([
    "missing summary",
    "missing permit",
    "missing pointer",
    "borrowed permit",
    "misbound permit",
    "wrong product binding",
    "stale thumbnail",
    "duplicate permit",
  ] as const)(
    "withholds a card with a %s without falling back to its valid source",
    async (fault) => {
      const f = await setup();
      const { t, target, peer } = f;
      const { s, g } = await bound(t, target.id),
        other = await bound(t, peer.id);
      const detail = await t.query(reads.getBySlug, { slug: target.card.slug });
      expect(detail?.id).toBe(target.id);
      await expectCards(f, target.card);
      // Deliberate privileged faults in derived tables, not application writes.
      await t.run(async ({ db }) => {
        switch (fault) {
          case "missing summary":
            return db.delete("productSummaries", s._id);
          case "missing permit":
            return db.delete("publicationGrants", g._id);
          case "missing pointer":
            return db.patch("productSummaries", s._id, { grantId: undefined });
          case "borrowed permit":
            return db.patch("productSummaries", s._id, {
              grantId: other.g._id,
            });
          case "misbound permit":
            return db.patch("publicationGrants", g._id, {
              summaryId: other.s._id,
            });
          case "wrong product binding":
            return db.patch("productSummaries", s._id, { productId: peer.id });
          case "stale thumbnail":
            return db.patch("productSummaries", s._id, {
              thumbnailUrl: "https://fixture.invalid/withheld",
            });
          case "duplicate permit": {
            await db.insert("publicationGrants", {
              productId: target.id,
              summaryId: s._id,
              digest: g.digest,
            });
            break;
          }
        }
      });
      if (fault === "duplicate permit") {
        const records = () =>
          t.run(async ({ db }) => ({
            source: await db.get("products", target.id),
            summary: await summaryFor(db, target.id),
            grants: await db
              .query("publicationGrants")
              .withIndex("by_product", (q) => q.eq("productId", target.id))
              .take(3),
          }));
        const before = await records();
        expect(before.grants).toHaveLength(2);
        // Valid domain input reaches the real synchronizer, where ambiguous
        // permits must abort the whole save, including its canonical replacement.
        await expect(
          t.mutation(writes.saveProduct, {
            id: target.id,
            data: { ...target.data, price: 980 },
          }),
        ).rejects.toThrow(/unique|duplicate/i);
        expect(await records()).toEqual(before);
      }
      await expectCards(f, null);
      expect(
        await t.query(reads.getBySlug, { slug: target.card.slug }),
      ).toEqual(detail);
    },
  );

  it("denies a stale summary on the original row with either its revoked or its current permit", async () => {
    const f = await setup();
    const { t, target } = f;
    const before = await bound(t, target.id);
    const data = { ...target.data, price: 655, stock: 0 };
    const card = { ...target.card, price: data.price, available: false };
    await t.mutation(writes.saveProduct, { id: target.id, data });
    const after = await bound(t, target.id);
    expect(after.s._id).toBe(before.s._id);
    expect(after.g._id).not.toBe(before.g._id);
    expect(
      await t.run(({ db }) => db.get("publicationGrants", before.g._id)),
    ).toBeNull();
    await expectCards(f, card);
    for (const grantId of [before.g._id, after.g._id]) {
      // Simulate a restore of only the derived payload on its original row.
      await t.run(({ db }) =>
        db.replace("productSummaries", before.s._id, {
          ...summaryBody(before.s),
          grantId,
        }),
      );
      await expectCards(f, null);
      expect(
        await t.query(reads.getBySlug, { slug: target.card.slug }),
      ).toMatchObject({ id: target.id, price: data.price, stock: 0 });
    }
    await t.mutation(writes.saveProduct, { id: target.id, data });
    await expectCards(f, card);
  });

  it("never treats a copy of a certified summary as the bound row", async () => {
    const f = await setup();
    const { t, target } = f;
    const { s, g } = await bound(t, target.id);
    const copy = await t.run(({ db }) =>
      db.insert("productSummaries", summaryBody(s)),
    );
    expect(copy).not.toBe(s._id);
    await expectCards(f, target.card);
    // Leave only the copy, with identical DTO, digest and grant pointer.
    await t.run(({ db }) => db.delete("productSummaries", s._id));
    expect(await t.run(({ db }) => db.get("publicationGrants", g._id))).toEqual(
      g,
    );
    await expectCards(f, null);
  });

  it("moves publication, checks the live category during reversal and revokes on disable and delete", async () => {
    vi.useFakeTimers();
    try {
      const f = await setup();
      const { t, right, target } = f;
      const active = await bound(t, target.id);
      const data = { ...target.data, categoryId: right };
      await t.mutation(writes.saveProduct, { id: target.id, data });
      const moved = await bound(t, target.id);
      expect(moved.s.categoryId).toBe(right);
      expect(
        await t.run(({ db }) => db.get("publicationGrants", active.g._id)),
      ).toBeNull();
      await expectCards(f, target.card, "right");
      expect(
        (await t.query(reads.getBySlug, { slug: target.card.slug }))?.category
          .id,
      ).toBe(right);
      // The move changed only the parent binding. A snapshot claiming the old
      // category must not reuse the new grant, even if its displayed fields match.
      await t.run(({ db }) =>
        db.replace("productSummaries", moved.s._id, {
          ...summaryBody(active.s),
          grantId: moved.g._id,
        }),
      );
      await expectCards(f, null);
      await t.run(({ db }) =>
        db.replace("productSummaries", moved.s._id, summaryBody(moved.s)),
      );
      for (const isActive of [false, true]) {
        await t.mutation(writes.saveCategory, {
          id: right,
          data: { ...category, isActive },
        });
        expect(
          await t.run(({ db }) => db.get("categories", right)),
        ).toMatchObject({ isActive, syncCursor: null });
        expect(await bound(t, target.id)).toEqual(moved);
        await expectCards(f, null);
        expect(
          await t.query(reads.getBySlug, { slug: target.card.slug }),
        ).toBeNull();
      }
      await t.finishAllScheduledFunctions(() => vi.runAllTimers());
      await expectCards(f, target.card, "right");
      await t.mutation(writes.saveProduct, {
        id: target.id,
        data: { ...data, isActive: false },
      });
      expect(await t.run(({ db }) => grantFor(db, target.id))).toBeNull();
      // Retaining the former published card cannot undo a real revocation.
      await t.run(({ db }) =>
        db.replace("productSummaries", moved.s._id, summaryBody(moved.s)),
      );
      await expectCards(f, null);
      expect(
        await t.query(reads.getBySlug, { slug: target.card.slug }),
      ).toBeNull();

      await t.mutation(writes.saveProduct, { id: target.id, data });
      const restored = await bound(t, target.id);
      expect(restored.g._id).not.toBe(moved.g._id);
      await t.mutation(writes.deleteProduct, { id: target.id });
      expect(
        await t.run(({ db }) =>
          Promise.all([
            db.get("products", target.id),
            summaryFor(db, target.id),
            grantFor(db, target.id),
          ]),
        ),
      ).toEqual([null, null, null]);
      // An orphaned copy after a real domain delete cannot restore publication.
      await t.run(({ db }) =>
        db.insert("productSummaries", summaryBody(restored.s)),
      );
      await expectCards(f, null);
      expect(
        await t.query(reads.getBySlug, { slug: target.card.slug }),
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses to certify an invalid legacy product even if its publication flag is true", async () => {
    const f = await setup();
    const { t, target } = f;
    const before = await bound(t, target.id);
    await t.run(async ({ db }) => {
      await db.patch("products", target.id, { price: -1 });
      await synchronize(db, target.id);
    });
    expect(
      await t.run(({ db }) => db.get("products", target.id)),
    ).toMatchObject({ price: -1, isActive: true, isPublished: true });
    expect(
      await t.run(({ db }) => db.get("publicationGrants", before.g._id)),
    ).toBeNull();
    await expectCards(f, null);
    expect(
      await t.query(reads.getBySlug, { slug: target.card.slug }),
    ).toBeNull();
  });

  it("rolls back source, card and permit after the real writer has staged all three", async () => {
    const f = await setup();
    const { t, target } = f;
    const committed = await bound(t, target.id);
    const source = await t.run(({ db }) => db.get("products", target.id));
    await expect(
      t.run(async (ctx) => {
        await ctx.runMutation(writes.saveProduct, {
          id: target.id,
          data: { ...target.data, price: 999 },
        });
        expect((await ctx.db.get("products", target.id))?.price).toBe(999);
        const staged = await summaryFor(ctx.db, target.id),
          permit = await grantFor(ctx.db, target.id);
        expect(staged).toMatchObject({
          _id: committed.s._id,
          price: 999,
          grantId: permit?._id,
        });
        expect(permit?.summaryId).toBe(committed.s._id);
        expect(
          await ctx.db.get("publicationGrants", committed.g._id),
        ).toBeNull();
        throw Error("ABORT_AFTER_STAGED_PROJECTION");
      }),
    ).rejects.toThrow("ABORT_AFTER_STAGED_PROJECTION");
    expect(await t.run(({ db }) => db.get("products", target.id))).toEqual(
      source,
    );
    expect(await bound(t, target.id)).toEqual(committed);
    await expectCards(f, target.card);
  });
});
