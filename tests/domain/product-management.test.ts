import { convexTest } from "convex-test";
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema";
import { grantFor, summaryFor } from "../../convex/summaryProjection";

const modules = import.meta.glob("../../convex/**/*.ts");
const products = api.products;
afterEach(() => {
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
      client.mutation(products.deleteAdmin, { id }),
    ).rejects.toThrow(error);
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
  await expect(
    admin.mutation(products.deleteAdmin, { id }),
  ).rejects.toThrow("NOT_FOUND");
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
    await expect(
      admin.mutation(products.createAdmin, args),
    ).rejects.toThrow();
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
  await expect(
    admin.mutation(products.deleteAdmin, { id }),
  ).rejects.toThrow("PRODUCT_HAS_MEDIA");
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
  await expect(
    admin.mutation(products.deleteAdmin, { id }),
  ).rejects.toThrow("PRODUCT_HAS_MEDIA");
});
