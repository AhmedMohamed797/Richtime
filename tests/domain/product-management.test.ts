import { convexTest } from "convex-test";
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema";
import { grantFor, summaryFor } from "../../convex/summaryProjection";

const modules = import.meta.glob("../../convex/**/*.ts");
const products = api.products;
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function fixture() {
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-admin");
  const t = convexTest(schema, modules);
  const user = (googleId: string) =>
    t.run(({ db }) => db.insert("users", { googleId, emailVerified: true }));
  const ownerUserId = await user("synthetic-admin");
  // Stub only the session lookup. getAuthUserId and requireAdmin run unchanged.
  const sessions = new Map([
    ["owner", ownerUserId],
    ["other", await user("synthetic-other")],
  ]);
  t.registerComponent("auth", defineSchema({}), {
    "./_generated/server.ts": async () => ({}),
    "./public.ts": async () => ({
      getSession: queryGeneric({
        args: { sessionId: v.string() },
        handler: (_, { sessionId }) => {
          const userId = sessions.get(sessionId);
          return userId ? { userId } : null;
        },
      }),
    }),
  });
  const admin = t.withIdentity({ subject: "owner" });
  const other = t.withIdentity({ subject: "other" });
  await t.run(({ db }) => db.insert("catalogReadState", { stage: "compact" }));
  const categoryId = await t.mutation(internal.catalog.saveCategory, {
    data: { name: "Fixture", isActive: true, sortOrder: 0 },
  });
  const data = {
    name: " Test Draft ",
    categoryId,
    description: "",
    price: 123,
    stock: 0,
    colors: [" Blue ", "Blue"],
    isOffer: true,
  };
  const snapshot = (id: Id<"products">) =>
    t.run(async ({ db }) => ({
      product: await db.get("products", id),
      summary: await summaryFor(db, id),
      grant: await grantFor(db, id),
    }));
  return { t, admin, other, ownerUserId, data, snapshot };
}

it("checks the provisioned administrator for every operation", async () => {
  const { t, admin, other, data } = await fixture();
  const id = await admin.mutation(products.createAdmin, { data });
  for (const client of [t, other]) {
    const error = client === t ? "UNAUTHENTICATED" : "UNAUTHORIZED_ADMIN";
    await expect(
      client.query(products.listAdmin, {
        paginationOpts: { cursor: null, numItems: 20 },
      }),
    ).rejects.toThrow(error);
    await expect(client.query(products.getAdmin, { id })).rejects.toThrow(
      error,
    );
    await expect(
      client.mutation(products.createAdmin, { data }),
    ).rejects.toThrow(error);
    await expect(
      client.mutation(products.updateAdmin, { id, data }),
    ).rejects.toThrow(error);
    await expect(
      client.mutation(products.updateCommerceAdmin, {
        id,
        expectedUpdatedAt: 0,
        stock: 1,
      }),
    ).rejects.toThrow(error);
    await expect(client.mutation(products.deleteAdmin, { id })).rejects.toThrow(
      error,
    );
  }
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "");
  await expect(admin.query(products.getAdmin, { id })).rejects.toThrow(
    "ADMIN_NOT_CONFIGURED",
  );
});

it("keeps drafts private and synchronizes cards through deletion", async () => {
  const { t, admin, data, snapshot } = await fixture();
  const id = await admin.mutation(products.createAdmin, { data });
  const slug = "test-draft";
  expect(await admin.query(products.getAdmin, { id })).toMatchObject({
    slug,
    isPublished: false,
    isActive: false,
    hasMedia: false,
    data: { name: "Test Draft", colors: ["Blue"] },
  });
  const before = await snapshot(id);
  expect(before.summary?.isPublished).toBe(false);
  expect(before.grant).toBeNull();
  await admin.mutation(products.updateAdmin, {
    id,
    data: { ...data, name: "Edited", price: 200, oldPrice: 300, stock: 2 },
  });
  expect(await snapshot(id)).toMatchObject({
    product: { slug, createdAt: before.product?.createdAt, isPublished: false },
    summary: {
      _id: before.summary?._id,
      name: "Edited",
      price: 200,
      isPublished: false,
    },
    grant: null,
  });
  expect(await t.query(products.getBySlug, { slug })).toBeNull();
  expect(await t.query(products.getByIds, { ids: [id] })).toEqual([]);
  const paginationOpts = { cursor: null, numItems: 20 };
  const offers = await t.query(products.listOffers, { paginationOpts });
  expect(offers.page).toEqual([]);
  await admin.mutation(products.deleteAdmin, { id });
  expect(await admin.query(products.getAdmin, { id })).toBeNull();
  expect(await snapshot(id)).toEqual({
    product: null,
    summary: null,
    grant: null,
  });
  await expect(
    admin.mutation(products.updateAdmin, { id, data }),
  ).rejects.toThrow("NOT_FOUND");
  await expect(admin.mutation(products.deleteAdmin, { id })).rejects.toThrow(
    "NOT_FOUND",
  );
});

it("lists compact admin products with filters, search and cursor pagination", async () => {
  const { t, admin, data } = await fixture();
  const otherCategory = await t.mutation(internal.catalog.saveCategory, {
    data: { name: "Other", isActive: true, sortOrder: 1 },
  });
  const seed = (
    name: string,
    categoryId: typeof data.categoryId,
    stock: number,
    isOffer: boolean,
  ) =>
    t.mutation(internal.catalog.saveProduct, {
      data: {
        ...data,
        name,
        categoryId,
        description: "Synthetic",
        stock,
        isOffer,
        isActive: true,
        images: [
          {
            publicId: `fixture/${stock}-${isOffer ? "offer" : "regular"}`,
            secureUrl:
              "https://res.cloudinary.com/richtime-test/image/upload/v1/fixture/image.webp",
            width: 10,
            height: 10,
            sortOrder: 0,
            isPrimary: true,
          },
        ],
      },
    });
  await seed("ألفا منشور", data.categoryId, 2, true);
  await seed("بيتا مخزون", otherCategory, 0, false);
  await admin.mutation(products.createAdmin, {
    data: {
      ...data,
      name: "جاما مسودة",
      description: "",
      stock: 5,
      isOffer: false,
    },
  });

  const first = await admin.query(products.listAdmin, {
    paginationOpts: { cursor: null, numItems: 1 },
  });
  expect(first.page).toHaveLength(1);
  expect(first.page[0]).toMatchObject({
    name: expect.any(String),
    price: expect.any(Number),
    stock: expect.any(Number),
    category: {
      id: expect.any(String),
      name: expect.any(String),
      slug: expect.any(String),
    },
  });
  expect(first.page[0]).not.toHaveProperty("colors");
  expect(first.page[0]).not.toHaveProperty("amazonUrl");

  const filtered = await admin.query(products.listAdmin, {
    paginationOpts: { cursor: null, numItems: 20 },
    search: "ألفا",
    publication: "published",
    stock: "in_stock",
    offers: "offers",
  });
  expect(filtered.page).toHaveLength(1);
  expect(filtered.page[0]).toMatchObject({
    name: "ألفا منشور",
    isPublished: true,
    isOffer: true,
    available: true,
  });

  const drafts = await admin.query(products.listAdmin, {
    paginationOpts: { cursor: null, numItems: 20 },
    publication: "unpublished",
  });
  expect(drafts.page).toHaveLength(1);
  expect(drafts.page[0]).toMatchObject({
    status: "draft",
    isPublished: false,
  });
});

it("paginates 5,000 isolated products without duplicate or missing sparse matches", async () => {
  const { t, admin, data } = await fixture();
  for (let batch = 0; batch < 10; batch++) {
    await t.run(async ({ db }) => {
      for (let offset = 0; offset < 500; offset++) {
        const index = batch * 500 + offset;
        await db.insert("products", {
          ...data,
          name: `منتج أداء ${index}`,
          normalizedName: `منتج اداء ${index}`,
          description: "Synthetic performance fixture",
          stock: index % 10 === 0 ? 0 : (index % 7) + 1,
          isOffer: index % 5 === 0,
          isActive: true,
          isPublished: index % 4 !== 0,
          slug: `performance-${index}`,
          images: [
            {
              publicId: `fixture/performance-${index}`,
              secureUrl:
                "https://res.cloudinary.com/richtime-test/image/upload/v1/fixture/performance.webp",
              width: 10,
              height: 10,
              sortOrder: 0,
              isPrimary: true,
            },
          ],
          createdAt: 1_700_000_000_000 + index,
          updatedAt: 1_700_000_000_000 + index,
        });
      }
    });
  }

  const ids = new Set<string>();
  let cursor: string | null = null;
  let pages = 0;
  while (true) {
    const page = (await admin.query(products.listAdmin, {
      paginationOpts: { cursor, numItems: 20 },
      stock: "out_of_stock",
      publication: "published",
      offers: "offers",
      sort: "oldest",
    })) as {
      page: Array<{
        id: string;
        stock: number;
        isPublished: boolean;
        isOffer: boolean;
      }>;
      isDone: boolean;
      continueCursor: string;
    };
    pages++;
    expect(page.page.length).toBeLessThanOrEqual(20);
    for (const row of page.page) {
      expect(ids.has(row.id)).toBe(false);
      ids.add(row.id);
      expect(row.stock).toBe(0);
      expect(row.isPublished).toBe(true);
      expect(row.isOffer).toBe(true);
    }
    if (page.isDone) break;
    cursor = page.continueCursor;
  }
  expect(ids.size).toBe(250);
  expect(pages).toBeGreaterThanOrEqual(1);

  const searchPage = await admin.query(products.listAdmin, {
    paginationOpts: { cursor: null, numItems: 20 },
    search: "أداء",
    publication: "published",
  });
  expect(searchPage.page.length).toBeLessThanOrEqual(20);
});

it("enforces slug, reference and field rules atomically", async () => {
  const { t, admin, data, snapshot } = await fixture();
  await admin.mutation(products.createAdmin, { data });
  const id = await admin.mutation(products.createAdmin, { data });
  const before = await snapshot(id);
  expect(before.product?.slug).toBe("test-draft-2");
  await expect(
    admin.mutation(products.updateAdmin, { id, data, slug: "Test Draft" }),
  ).rejects.toThrow("SLUG_TAKEN");
  const categoryId = await t.mutation(internal.catalog.saveCategory, {
    data: { name: "Removed", isActive: false, sortOrder: 1 },
  });
  await t.mutation(internal.catalog.deleteCategory, { id: categoryId });
  for (const invalid of [
    { categoryId },
    { price: 1.5 },
    { oldPrice: 124.5 },
    { oldPrice: 123 },
    { stock: -1 },
    { colors: [" "] },
    { amazonUrl: "https://fixture.invalid/" },
    { isPublished: true },
    { isActive: true },
    { images: [] },
  ]) {
    const args = { data: { ...data, ...invalid } };
    await expect(admin.mutation(products.createAdmin, args)).rejects.toThrow();
    await expect(
      admin.mutation(products.updateAdmin, { ...args, id }),
    ).rejects.toThrow();
  }
  expect(await snapshot(id)).toEqual(before);
});

it.each([false, true])("guards media (active %s)", async (isActive) => {
  const { t, admin, data, snapshot } = await fixture();
  const id = await t.mutation(internal.catalog.saveProduct, {
    data: {
      ...data,
      description: "Synthetic",
      isActive,
      images: [
        {
          publicId: "fixture/image",
          secureUrl: "https://fixture.invalid/image",
          width: 10,
          height: 10,
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    },
  });
  const before = await snapshot(id);
  expect(Boolean(before.grant)).toBe(isActive);
  await expect(
    admin.mutation(products.updateAdmin, { id, data }),
  ).rejects.toThrow("PRODUCT_HAS_MEDIA");
  await expect(admin.mutation(products.deleteAdmin, { id })).rejects.toThrow(
    "PRODUCT_HAS_MEDIA",
  );
  expect(await snapshot(id)).toEqual(before);
  const cards = await t.query(products.getByIds, { ids: [id] });
  expect(cards).toHaveLength(isActive ? 1 : 0);
});

it("blocks a reserved asset even with an empty gallery", async () => {
  const { t, admin, data, ownerUserId } = await fixture();
  const id = await admin.mutation(products.createAdmin, { data });
  await t.run(({ db }) =>
    db.insert("mediaAssets", {
      ownerUserId,
      ticketId: "fixture",
      publicId: "fixture/image",
      cloudName: "fixture",
      environment: "test",
      folder: "fixture",
      assetType: "product",
      purpose: "upload",
      status: "attached",
      referenceCount: 1,
      referenceType: "product",
      referenceId: id,
      authorizationExpiresAt: 1,
      signatureExpiresAt: 1,
      signatureIssuedAt: 0,
      attemptCount: 0,
      createdAt: 0,
      updatedAt: 0,
    }),
  );
  expect((await admin.query(products.getAdmin, { id }))?.hasMedia).toBe(true);
  await expect(
    admin.mutation(products.updateAdmin, { id, data }),
  ).rejects.toThrow("PRODUCT_HAS_MEDIA");
  await expect(admin.mutation(products.deleteAdmin, { id })).rejects.toThrow(
    "PRODUCT_HAS_MEDIA",
  );
});

async function mediaFixture() {
  // Leave all scheduled provider actions frozen.
  vi.useFakeTimers();
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "fixture");
  vi.stubEnv("CLOUDINARY_UPLOAD_FOLDER", "fixture");
  vi.stubEnv("CLOUDINARY_API_KEY", "unused");
  vi.stubEnv("CLOUDINARY_API_SECRET", "unused");
  const base = await fixture();
  const { t, admin, ownerUserId } = base;
  let serial = 0;
  async function upload(overrides: Partial<Doc<"mediaAssets">> = {}) {
    const ticketId = String(++serial);
    const publicId = "fixture/" + ticketId;
    const secureUrl =
      "https://res.cloudinary.com/fixture/image/upload/v1/" +
      publicId +
      ".webp";
    const assetId = await t.run(({ db }) =>
      db.insert("mediaAssets", {
        ownerUserId,
        ticketId,
        publicId,
        secureUrl,
        cloudName: "fixture",
        environment: "fixture",
        folder: "fixture",
        assetType: "product",
        purpose: "upload",
        status: "verified",
        referenceCount: 0,
        authorizationExpiresAt: 1,
        signatureExpiresAt: 1,
        signatureIssuedAt: 0,
        providerAssetId: "provider-" + ticketId,
        providerVersion: 1,
        width: 100,
        height: 50,
        bytes: 1200,
        format: "webp",
        attemptCount: 0,
        createdAt: 0,
        updatedAt: 0,
        ...overrides,
      }),
    );
    return {
      assetId,
      publicId,
      secureUrl,
      item: { assetId, isPrimary: true },
      read: () => t.run(({ db }) => db.get("mediaAssets", assetId)),
    };
  }
  async function version(id: Id<"products">) {
    const row = await admin.query(products.getAdmin, { id });
    if (!row) throw new Error("Missing fixture");
    return { id, expectedUpdatedAt: row.updatedAt };
  }
  return { ...base, upload, version };
}

it("binds verified images, reorders the primary and protects direct access", async () => {
  const { t, admin, other, data, upload, version, snapshot } =
    await mediaFixture();
  const a = await upload();
  const b = await upload();
  const gallery = [a.item, { ...b.item, isPrimary: false }];
  await expect(
    other.mutation(products.createAdmin, { data, gallery }),
  ).rejects.toThrow("UNAUTHORIZED_ADMIN");
  const id = await admin.mutation(products.createAdmin, { data, gallery });
  expect(
    (await admin.query(products.getAdmin, { id }))?.previews,
  ).toContainEqual({
    assetId: a.assetId,
    src: a.secureUrl,
    width: 100,
    height: 50,
  });
  await expect(other.query(products.getAdmin, { id })).rejects.toThrow(
    "UNAUTHORIZED_ADMIN",
  );
  expect(await a.read()).toMatchObject({
    referenceId: id,
    referenceCount: 1,
    status: "attached",
  });
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: a.assetId }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  await expect(
    admin.mutation(api.media.requestDeletion, { publicId: a.publicId }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  await admin.mutation(products.updateAdmin, {
    ...(await version(id)),
    data,
    gallery: [b.item, { ...a.item, isPrimary: false }],
  });
  const row = await snapshot(id);
  expect(row.product?.images.map((i) => i.sortOrder)).toEqual([0, 1]);
  expect(row.summary?.thumbnailUrl).toBe(b.secureUrl);
  expect(row.grant).toBeNull();
  expect(await t.query(products.getByIds, { ids: [id] })).toEqual([]);
  expect((await a.read())?.referenceCount).toBe(1);
});

it("queues detached assets once on removal and draft deletion", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const b = await upload();
  const id = await admin.mutation(products.createAdmin, {
    data,
    gallery: [a.item, { ...b.item, isPrimary: false }],
  });
  await admin.mutation(products.updateAdmin, {
    ...(await version(id)),
    data,
    gallery: [b.item],
  });
  expect(await a.read()).toMatchObject({
    status: "deleting",
    referenceCount: 0,
  });
  expect((await b.read())?.status).toBe("attached");
  expect(
    await admin.mutation(api.media.requestDeletion, { publicId: a.publicId }),
  ).toMatchObject({ duplicate: true });
  await admin.mutation(products.deleteAdmin, await version(id));
  expect(await snapshot(id)).toEqual({
    product: null,
    summary: null,
    grant: null,
  });
  const requests = await t.query(internal.media.listDeletionRequests, {});
  expect(requests).toHaveLength(2);
  const retry = { requestId: requests[1]!._id };
  expect(await t.query(internal.media.listDeletionRequests, retry)).toEqual([
    requests[1],
  ]);
  await t.mutation(internal.media.failDeletion, { ...retry, code: "fixture" });
  expect(await t.query(internal.media.listDeletionRequests, retry)).toEqual([]);
  vi.setSystemTime(Date.now() + 300_001);
  expect(
    await t.query(internal.media.listDeletionRequests, retry),
  ).toMatchObject([{ status: "pending", retryCount: 1 }]);
  const request = requests[0]!;
  const args = { id: request._id };
  expect(await t.query(internal.media.canProcessDeletion, args)).toBe(true);
  await t.run(({ db }) => db.patch(request.assetId, { referenceCount: 1 }));
  expect(await t.query(internal.media.canProcessDeletion, args)).toBe(false);
});

it("replaces a published primary atomically and refuses incomplete edits", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const b = await upload({ purpose: "replacement", replacementOf: a.assetId });
  const fields = { ...data, description: "Synthetic" };
  const id = await admin.mutation(products.createAdmin, {
    data: fields,
    gallery: [a.item],
  });
  await admin.mutation(products.publishAdmin, await version(id));
  const before = await snapshot(id);
  const args = { ...(await version(id)), data: fields };
  await expect(
    admin.mutation(products.updateAdmin, { ...args, gallery: [] }),
  ).rejects.toThrow("INCOMPLETE_PRODUCT");
  expect(await snapshot(id)).toEqual(before);
  expect((await a.read())?.status).toBe("attached");
  await admin.mutation(products.updateAdmin, { ...args, gallery: [b.item] });
  const after = await snapshot(id);
  expect(after.summary?.thumbnailUrl).toBe(b.secureUrl);
  expect(after.grant?._id).not.toBe(before.grant?._id);
  expect(await t.query(products.getByIds, { ids: [id] })).toHaveLength(1);
  expect((await a.read())?.status).toBe("deleting");
  expect((await b.read())?.referenceId).toBe(id);
});

it("rejects foreign, invalid, unverified, duplicate and excess images", async () => {
  const { t, admin, data, upload } = await mediaFixture();
  const ownerUserId = await t.run(({ db }) =>
    db.insert("users", { googleId: "foreign", emailVerified: true }),
  );
  const good = await upload();
  for (const bad of [
    await upload({ ownerUserId }),
    await upload({ status: "pending" }),
    await upload({ status: "deleting" }),
    await upload({ environment: "elsewhere" }),
    await upload({ assetType: "category" }),
    await upload({ width: 0 }),
    await upload({ secureUrl: "https://fixture.invalid/bad" }),
    await upload({ secureUrl: good.secureUrl }),
    await upload({ purpose: "replacement", replacementOf: "other" }),
    good,
  ]) {
    const gallery = [good.item, { ...bad.item, isPrimary: false }];
    await expect(
      admin.mutation(products.createAdmin, { data, gallery }),
    ).rejects.toThrow();
  }
  expect((await good.read())?.status).toBe("verified");
  const gallery = [good.item];
  for (let n = 1; n < 7; n++)
    gallery.push({ ...(await upload()).item, isPrimary: false });
  await expect(
    admin.mutation(products.createAdmin, { data, gallery }),
  ).rejects.toThrow("IMAGE_LIMIT");
  await admin.mutation(products.createAdmin, {
    data,
    gallery: gallery.slice(0, 6),
  });
});

it("serializes competing claims and rejects stale gallery changes", async () => {
  const { admin, data, upload, version } = await mediaFixture();
  const a = await upload();
  const b = await upload();
  const create = () =>
    admin.mutation(products.createAdmin, { data, gallery: [a.item] });
  const claims = await Promise.allSettled([create(), create()]);
  expect(claims.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const winner = claims.find((r) => r.status === "fulfilled")!;
  const args = { ...(await version(winner.value)), data };
  const changes = await Promise.allSettled(
    [a, b].map((asset) =>
      admin.mutation(products.updateAdmin, { ...args, gallery: [asset.item] }),
    ),
  );
  expect(changes.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(
    admin.mutation(products.deleteAdmin, {
      id: args.id,
      expectedUpdatedAt: args.expectedUpdatedAt,
    }),
  ).rejects.toThrow("STALE_PRODUCT");
});

it("restricts both publication transitions and rejects stale revisions", async () => {
  const { t, admin, other, data, upload, version, snapshot } =
    await mediaFixture();
  const a = await upload();
  const id = await admin.mutation(products.createAdmin, {
    data: { ...data, description: "Synthetic" },
    gallery: [a.item],
  });
  const draft = await version(id);
  const draftPage = await admin.query(products.listAdmin, {
    paginationOpts: { cursor: null, numItems: 20 },
    publication: "unpublished",
  });
  expect(draftPage.page.map((row) => row.id)).toContain(id);
  for (const operation of [products.publishAdmin, products.unpublishAdmin]) {
    await expect(t.mutation(operation, draft)).rejects.toThrow(
      "UNAUTHENTICATED",
    );
    await expect(other.mutation(operation, draft)).rejects.toThrow(
      "UNAUTHORIZED_ADMIN",
    );
  }
  await admin.mutation(products.publishAdmin, draft);
  expect(
    (
      await admin.query(products.listAdmin, {
        paginationOpts: { cursor: null, numItems: 20 },
        publication: "published",
      })
    ).page.map((row) => row.id),
  ).toContain(id);
  await expect(admin.mutation(products.unpublishAdmin, draft)).rejects.toThrow(
    "STALE_PRODUCT",
  );
  const live = await version(id);
  await admin.mutation(products.unpublishAdmin, live);
  expect(
    (
      await admin.query(products.listAdmin, {
        paginationOpts: { cursor: null, numItems: 20 },
        publication: "unpublished",
      })
    ).page.map((row) => row.id),
  ).toContain(id);
  await expect(admin.mutation(products.publishAdmin, live)).rejects.toThrow(
    "STALE_PRODUCT",
  );
  expect(await snapshot(id)).toMatchObject({
    product: { isPublished: false, isActive: false },
    summary: { isPublished: false },
    grant: null,
  });
  expect((await a.read())?.referenceId).toBe(id);
  expect(await t.query(products.getByIds, { ids: [id] })).toEqual([]);
});

it("requires a settled category, description and one verified primary", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const id = await admin.mutation(products.createAdmin, { data });
  const publish = async () =>
    admin.mutation(products.publishAdmin, await version(id));
  const fields = { ...data, description: "Synthetic" };
  for (const [description, gallery] of [
    ["Synthetic", []],
    ["", [a.item]],
    ["Synthetic", [{ ...a.item, isPrimary: false }]],
  ] as const) {
    await admin.mutation(products.updateAdmin, {
      ...(await version(id)),
      data: { ...data, description },
      gallery: [...gallery],
    });
    await expect(publish()).rejects.toThrow("INCOMPLETE_PRODUCT");
  }
  await admin.mutation(products.updateAdmin, {
    ...(await version(id)),
    data: fields,
    gallery: [a.item],
  });
  for (const patch of [
    { isActive: false },
    { isActive: true, syncCursor: null },
  ]) {
    await t.run(({ db }) => db.patch(data.categoryId, patch));
    await expect(publish()).rejects.toThrow("CATEGORY_NOT_VISIBLE");
  }
  await t.run(async ({ db }) => {
    await db.patch(data.categoryId, { syncCursor: undefined });
    await db.patch(a.assetId, { status: "failed" });
  });
  await expect(publish()).rejects.toThrow("PRODUCT_HAS_MEDIA");
  expect((await snapshot(id)).grant).toBeNull();
});

it("validates live edits, suppresses links at zero stock and deletes atomically", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const fields = {
    ...data,
    description: "Synthetic",
    oldPrice: 140,
    amazonUrl: "https://www.amazon.eg/fixture",
    jumiaUrl: "https://jumia.com.eg/fixture",
  };
  const id = await admin.mutation(products.createAdmin, {
    data: fields,
    gallery: [a.item],
  });
  await admin.mutation(products.publishAdmin, await version(id));
  const before = await snapshot(id);
  const slug = before.product!.slug;
  const detail = () => t.query(products.getBySlug, { slug });
  expect(await detail()).toMatchObject({ stock: 0, available: false });
  expect((await detail())?.amazonUrl).toBeUndefined();
  expect((await detail())?.jumiaUrl).toBeUndefined();
  const hidden = await t.mutation(internal.catalog.saveCategory, {
    data: { name: "Hidden", isActive: false, sortOrder: 1 },
  });
  const revision = await version(id);
  for (const invalid of [
    { price: -1 },
    { price: 1.5 },
    { oldPrice: fields.price },
    { stock: -1 },
    { stock: 0.5 },
    { amazonUrl: "https://amazon.eg.invalid/" },
    { jumiaUrl: "http://jumia.com.eg/" },
    { categoryId: hidden },
  ]) {
    await expect(
      admin.mutation(products.updateAdmin, {
        ...revision,
        data: { ...fields, ...invalid },
      }),
    ).rejects.toThrow();
  }
  expect(await snapshot(id)).toEqual(before);
  await admin.mutation(products.updateAdmin, {
    ...revision,
    data: { ...fields, stock: 1, price: 130 },
  });
  expect(await detail()).toMatchObject({
    stock: 1,
    available: true,
    amazonUrl: fields.amazonUrl,
    jumiaUrl: fields.jumiaUrl,
    price: 130,
  });
  await expect(admin.mutation(products.deleteAdmin, revision)).rejects.toThrow(
    "STALE_PRODUCT",
  );
  await admin.mutation(products.deleteAdmin, await version(id));
  expect(await detail()).toBeNull();
  expect(await snapshot(id)).toEqual({
    product: null,
    summary: null,
    grant: null,
  });
  expect(await a.read()).toMatchObject({
    status: "deleting",
    referenceCount: 0,
  });
  expect(await t.query(internal.media.listDeletionRequests, {})).toHaveLength(
    1,
  );
});

it("applies offer, stock and price patches without replacing live content", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const fields = {
    ...data,
    description: "Synthetic",
    oldPrice: 140,
    isOffer: false,
    amazonUrl: "https://www.amazon.eg/fixture",
    jumiaUrl: "https://jumia.com.eg/fixture",
  };
  const id = await admin.mutation(products.createAdmin, {
    data: fields,
    gallery: [a.item],
  });
  await admin.mutation(products.publishAdmin, await version(id));
  const before = await snapshot(id);
  const slug = before.product!.slug;
  const detail = () => t.query(products.getBySlug, { slug });
  const offers = () =>
    t.query(products.listOffers, {
      paginationOpts: { cursor: null, numItems: 10 },
    });

  expect((await offers()).page).toEqual([]);
  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(id)),
    price: 120,
    oldPrice: null,
    stock: 3,
    isOffer: true,
  });
  const updated = await snapshot(id);
  expect(updated.product).toMatchObject({
    name: fields.name.trim(),
    description: fields.description,
    images: before.product?.images,
    price: 120,
    stock: 3,
    isOffer: true,
    isPublished: true,
  });
  expect(updated.product?.oldPrice).toBeUndefined();
  expect(updated.summary).toMatchObject({
    _id: before.summary?._id,
    price: 120,
    isOffer: true,
    available: true,
  });
  expect(updated.summary?.oldPrice).toBeUndefined();
  expect(updated.grant).toMatchObject({ productId: id });
  expect(updated.summary?.grantId).toBe(updated.grant?._id);
  expect(await detail()).toMatchObject({
    price: 120,
    stock: 3,
    available: true,
    amazonUrl: fields.amazonUrl,
    jumiaUrl: fields.jumiaUrl,
  });
  expect((await offers()).page.map((p) => p.id)).toEqual([id]);

  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(id)),
    stock: 0,
    oldPrice: 150,
  });
  expect(await snapshot(id)).toMatchObject({
    product: { stock: 0, oldPrice: 150, isPublished: true },
    summary: { price: 120, available: false, isOffer: true },
  });
  expect((await snapshot(id)).grant).not.toBeNull();
  expect(await detail()).toMatchObject({ stock: 0, available: false });
  expect((await detail())?.amazonUrl).toBeUndefined();
  expect((await detail())?.jumiaUrl).toBeUndefined();
  expect((await offers()).page.map((p) => p.id)).toEqual([id]);

  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(id)),
    amazonUrl: null,
    jumiaUrl: null,
  });
  expect((await snapshot(id)).product).toMatchObject({
    stock: 0,
    isOffer: true,
  });
});

it("rejects invalid commerce patches, stale revisions and missing products", async () => {
  const { t, admin, data, snapshot } = await mediaFixture();
  const id = await admin.mutation(products.createAdmin, { data });
  const before = await snapshot(id);
  const current = await admin.query(products.getAdmin, { id });
  for (const invalid of [
    { price: -1 },
    { price: 1.5 },
    { stock: -1 },
    { stock: 0.5 },
    { price: 100, oldPrice: 100 },
    { oldPrice: 1 },
    { amazonUrl: "https://amazon.eg.invalid/fixture" },
    { jumiaUrl: "http://jumia.com.eg/fixture" },
  ]) {
    await expect(
      admin.mutation(products.updateCommerceAdmin, {
        id,
        expectedUpdatedAt: current!.updatedAt,
        ...invalid,
      }),
    ).rejects.toThrow();
  }
  expect(await snapshot(id)).toEqual(before);

  const revision = await admin.query(products.getAdmin, { id });
  await admin.mutation(products.updateCommerceAdmin, {
    id,
    expectedUpdatedAt: revision!.updatedAt,
    stock: 2,
  });
  await expect(
    admin.mutation(products.updateCommerceAdmin, {
      id,
      expectedUpdatedAt: revision!.updatedAt,
      stock: 1,
    }),
  ).rejects.toThrow("STALE_PRODUCT");
  expect((await snapshot(id)).product?.stock).toBe(2);

  await admin.mutation(products.deleteAdmin, { id });
  await expect(
    admin.mutation(products.updateCommerceAdmin, {
      id,
      expectedUpdatedAt: 0,
      stock: 1,
    }),
  ).rejects.toThrow("NOT_FOUND");
  expect(
    await t.query(products.listOffers, {
      paginationOpts: { cursor: null, numItems: 10 },
    }),
  ).toMatchObject({ page: [] });
});

it("keeps quick commerce edits equivalent to the full editor", async () => {
  const { admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const id = await admin.mutation(products.createAdmin, {
    data: { ...data, description: "Synthetic" },
    gallery: [a.item],
  });
  await admin.mutation(products.publishAdmin, await version(id));
  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(id)),
    price: 900,
    oldPrice: 1200,
    stock: 2,
    isOffer: false,
    amazonUrl: "https://www.amazon.eg/fixture",
    jumiaUrl: null,
  });
  const quick = await snapshot(id);
  const product = quick.product!;
  await admin.mutation(products.updateAdmin, {
    ...(await version(id)),
    data: {
      categoryId: product.categoryId,
      name: product.name,
      description: product.description,
      price: product.price,
      oldPrice: product.oldPrice,
      stock: product.stock,
      colors: product.colors,
      amazonUrl: product.amazonUrl,
      jumiaUrl: product.jumiaUrl,
      isOffer: product.isOffer,
    },
  });
  const full = await snapshot(id);
  expect({ ...full.product!, updatedAt: 0 }).toEqual({
    ...quick.product!,
    updatedAt: 0,
  });
  expect(full.summary).toEqual(quick.summary);
  expect(full.grant).toEqual(quick.grant);
});

it("aligns filters, public offers and media with commerce changes", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const b = await upload();
  const fields = {
    ...data,
    description: "Synthetic",
    stock: 4,
    isOffer: false,
    amazonUrl: "https://www.amazon.eg/fixture",
    jumiaUrl: "https://jumia.com.eg/fixture",
  };
  const first = await admin.mutation(products.createAdmin, {
    data: fields,
    gallery: [a.item],
  });
  const second = await admin.mutation(products.createAdmin, {
    data: { ...fields, name: "Second Draft" },
    gallery: [b.item],
  });
  await admin.mutation(products.publishAdmin, await version(first));
  await admin.mutation(products.publishAdmin, await version(second));
  const listing = (args: {
    stock?: "in_stock" | "out_of_stock";
    offers?: "offers" | "not_offers";
  }) =>
    admin.query(products.listAdmin, {
      paginationOpts: { cursor: null, numItems: 20 },
      ...args,
    });
  const offers = () =>
    t.query(products.listOffers, {
      paginationOpts: { cursor: null, numItems: 20 },
    });
  const before = await snapshot(first);
  expect((await offers()).page).toEqual([]);
  expect((await listing({ stock: "in_stock" })).page).toHaveLength(2);

  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(first)),
    price: 1000,
    oldPrice: 1500,
    stock: 0,
    isOffer: true,
  });
  expect(
    (await listing({ stock: "out_of_stock" })).page.map((p) => p.id),
  ).toEqual([first]);
  expect((await listing({ stock: "in_stock" })).page.map((p) => p.id)).toEqual([
    second,
  ]);
  expect((await listing({ offers: "offers" })).page.map((p) => p.id)).toEqual([
    first,
  ]);
  const updated = await snapshot(first);
  expect(updated.product?.images).toEqual(before.product?.images);
  expect(updated.summary).toMatchObject({
    price: 1000,
    oldPrice: 1500,
    available: false,
    isOffer: true,
  });
  expect(updated.summary?.grantId).toBe(updated.grant?._id);
  expect((await offers()).page.map((p) => p.id)).toEqual([first]);
  expect(await a.read()).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });

  const slug = updated.product!.slug;
  expect(await t.query(products.getBySlug, { slug })).toMatchObject({
    stock: 0,
    available: false,
  });
  expect(
    (await t.query(products.getBySlug, { slug }))?.amazonUrl,
  ).toBeUndefined();

  const revision = await version(first);
  await admin.mutation(products.updateCommerceAdmin, {
    ...revision,
    price: 1100,
  });
  await expect(
    admin.mutation(products.updateCommerceAdmin, {
      ...revision,
      stock: 5,
    }),
  ).rejects.toThrow("STALE_PRODUCT");
  const afterStale = await snapshot(first);
  expect(afterStale.product?.images).toEqual(before.product?.images);
  expect(afterStale.product?.stock).toBe(0);
  expect(await a.read()).toMatchObject({ referenceCount: 1 });

  await admin.mutation(products.updateCommerceAdmin, {
    ...(await version(first)),
    isOffer: false,
    amazonUrl: null,
    jumiaUrl: null,
  });
  expect((await offers()).page).toEqual([]);
  const cleared = await snapshot(first);
  expect(cleared.product?.amazonUrl).toBeUndefined();
  expect(cleared.product?.jumiaUrl).toBeUndefined();
  expect(cleared.product?.isOffer).toBe(false);
  expect(cleared.summary?.grantId).toBe(cleared.grant?._id);
});

it("withdraws a product even if its media verification has broken", async () => {
  const { t, admin, data, upload, version, snapshot } = await mediaFixture();
  const a = await upload();
  const id = await admin.mutation(products.createAdmin, {
    data: { ...data, description: "Synthetic" },
    gallery: [a.item],
  });
  await admin.mutation(products.publishAdmin, await version(id));
  await t.run(({ db }) => db.patch(a.assetId, { providerVersion: 0 }));
  await expect(
    admin.mutation(products.deleteAdmin, await version(id)),
  ).rejects.toThrow("MEDIA_VERSION_INVALID");
  await admin.mutation(products.unpublishAdmin, await version(id));
  expect((await snapshot(id)).grant).toBeNull();
  expect((await a.read())?.referenceCount).toBe(1);
  await expect(
    admin.mutation(products.publishAdmin, await version(id)),
  ).rejects.toThrow("MEDIA_VERSION_INVALID");
});

it("cleans only expired unreferenced product tickets and preserves active reservations", async () => {
  const { t, admin, other } = await mediaFixture();
  const issue = () =>
    admin.mutation(api.media.authorizeUpload, {
      assetType: "product",
      purpose: "upload",
    });
  const a = await issue();
  const b = await issue();
  const c = await issue();
  const d = await issue();
  const cleanup = (assetId: typeof a.ticketId) =>
    t.mutation(internal.media.cleanupProductUpload, { assetId });
  await expect(
    other.mutation(api.media.abandonUpload, { assetId: a.ticketId }),
  ).rejects.toThrow("UNAUTHORIZED_ADMIN");
  await admin.mutation(api.media.abandonUpload, { assetId: a.ticketId });
  await t.run(async ({ db }) => {
    await db.patch(b.ticketId, {
      status: "attached",
      referenceCount: 1,
      referenceType: "product",
      referenceId: "fixture",
    });
    await db.patch(c.ticketId, { status: "verifying" });
    await db.patch(d.ticketId, { status: "verified" });
  });
  await cleanup(a.ticketId);
  expect(await t.query(internal.media.listDeletionRequests, {})).toHaveLength(
    0,
  );
  vi.setSystemTime(Date.now() + 86_400_001);
  for (const id of [a.ticketId, b.ticketId, c.ticketId, d.ticketId, a.ticketId])
    await cleanup(id);
  const requests = await t.query(internal.media.listDeletionRequests, {});
  expect(requests.map((r) => r.assetId).sort()).toEqual(
    [a.ticketId, d.ticketId].sort(),
  );
  expect(await t.run(({ db }) => db.get(b.ticketId))).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });
});

it("extends the 24-hour orphan grace for active editors without extending upload permission", async () => {
  const { admin, other, t } = await mediaFixture();
  const ticket = await admin.mutation(api.media.authorizeUpload, {
    assetType: "product",
    purpose: "upload",
  });
  const assetId = ticket.ticketId;
  await t.run(({ db }) =>
    db.patch(assetId, {
      status: "verified",
      width: 20,
      height: 30,
      bytes: 1200,
      format: "webp",
      providerVersion: 1,
      providerAssetId: "fixture",
      secureUrl:
        "https://res.cloudinary.com/fixture/image/upload/v1/" +
        ticket.publicId +
        ".webp",
    }),
  );
  const start = Date.now();
  const hour = 3600000;
  vi.setSystemTime(start + 23 * hour);
  const keep = api.media.keepProductUploads;
  const args = { assetIds: [assetId] };
  await expect(t.mutation(keep, args)).rejects.toThrow("UNAUTHENTICATED");
  await expect(other.mutation(keep, args)).rejects.toThrow(
    "UNAUTHORIZED_ADMIN",
  );
  await expect(
    admin.mutation(keep, { assetIds: Array(7).fill(assetId) }),
  ).rejects.toThrow("IMAGE_LIMIT");
  await admin.mutation(keep, args);
  vi.setSystemTime(start + 24 * hour);
  await t.mutation(internal.media.cleanupProductUpload, { assetId });
  expect(await t.query(internal.media.listDeletionRequests, {})).toHaveLength(
    0,
  );
  expect(await t.run(({ db }) => db.get(assetId))).toMatchObject({
    authorizationExpiresAt: ticket.authorizationExpiresAt,
    signatureExpiresAt: ticket.signatureExpiresAt,
    referenceCount: 0,
    status: "verified",
  });
  vi.setSystemTime(start + 47 * hour);
  await t.mutation(internal.media.cleanupProductUpload, { assetId });
  expect(await t.query(internal.media.listDeletionRequests, {})).toHaveLength(
    1,
  );
  await expect(admin.mutation(keep, args)).rejects.toThrow(
    "MEDIA_ASSET_NOT_ATTACHABLE",
  );
});
