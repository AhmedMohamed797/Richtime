import { convexTest } from "convex-test";
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");
const settings = api.settings;
afterEach(() => {
  vi.unstubAllEnvs();
});

async function fixture() {
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-admin");
  const t = convexTest(schema, modules);
  const user = (googleId: string) =>
    t.run(({ db }) => db.insert("users", { googleId, emailVerified: true }));
  const ownerId = await user("synthetic-admin");
  const sessions = new Map([
    ["owner", ownerId],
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
  await t.run(({ db }) => db.insert("catalogReadState", { stage: "compact" }));
  return {
    t,
    admin: t.withIdentity({ subject: "owner" }),
    other: t.withIdentity({ subject: "other" }),
    ownerId,
  };
}

const bannerImage = {
  publicId: "fixture/banner",
  secureUrl: "https://res.cloudinary.com/fixture/image/upload/v1/banner.webp",
  width: 1200,
  height: 400,
  alt: "  شعار المتجر  ",
  isPrimary: true,
  sortOrder: 0,
};

it("requires the provisioned administrator and preserves empty defaults", async () => {
  const { t, admin, other } = await fixture();
  expect(await admin.query(settings.getAdmin, {})).toBeNull();
  expect(await t.query(settings.getPublic, {})).toBeNull();
  for (const client of [t, other]) {
    const code = client === t ? "UNAUTHENTICATED" : "UNAUTHORIZED_ADMIN";
    await expect(client.query(settings.getAdmin, {})).rejects.toThrow(code);
    await expect(
      client.mutation(settings.saveAdmin, { data: {} }),
    ).rejects.toThrow(code);
  }
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "");
  await expect(admin.query(settings.getAdmin, {})).rejects.toThrow(
    "ADMIN_NOT_CONFIGURED",
  );
  await expect(t.query(settings.getPublic, {})).resolves.toBeNull();
});

it("normalizes, separates public fields and clears optional values", async () => {
  const { t, admin } = await fixture();
  const id = await admin.mutation(settings.saveAdmin, {
    data: {
      bannerTitle: "  عروض اليوم  ",
      bannerImage,
      phone: " +20 100 123 4567 ",
      whatsappNumber: "01001234567",
      email: "  contact@richtime.example  ",
      socialLinks: [
        { label: "  فيسبوك  ", url: "https://facebook.com/richtime" },
      ],
    },
  });
  expect(typeof id.id).toBe("string");
  expect(await admin.query(settings.getAdmin, {})).toMatchObject({
    bannerTitle: "عروض اليوم",
    phone: "+20 100 123 4567",
    whatsappNumber: "01001234567",
    email: "contact@richtime.example",
    socialLinks: [{ label: "فيسبوك", url: "https://facebook.com/richtime" }],
  });
  expect((await admin.query(settings.getAdmin, {}))?.bannerImage?.alt).toBe(
    "شعار المتجر",
  );
  const pub = await t.query(settings.getPublic, {});
  expect(pub).toEqual({
    bannerTitle: "عروض اليوم",
    bannerImageUrl: bannerImage.secureUrl,
    bannerAlt: "شعار المتجر",
    phone: "+20 100 123 4567",
    whatsappNumber: "01001234567",
    email: "contact@richtime.example",
    socialLinks: [{ label: "فيسبوك", url: "https://facebook.com/richtime" }],
  });
  expect(Object.keys(pub ?? {}).sort()).toEqual([
    "bannerAlt",
    "bannerImageUrl",
    "bannerTitle",
    "email",
    "phone",
    "socialLinks",
    "whatsappNumber",
  ]);

  const second = await admin.mutation(settings.saveAdmin, { data: {} });
  expect(second.id).toBe(id.id);
  const cleared = await admin.query(settings.getAdmin, {});
  expect(cleared).toMatchObject({ id: id.id });
  expect(cleared?.bannerTitle).toBeUndefined();
  expect(cleared?.bannerImage).toBeUndefined();
  expect(cleared?.phone).toBeUndefined();
  expect(cleared?.whatsappNumber).toBeUndefined();
  expect(cleared?.email).toBeUndefined();
  expect(cleared?.socialLinks).toBeUndefined();
  expect(await t.query(settings.getPublic, {})).toEqual({
    bannerTitle: undefined,
    bannerImageUrl: undefined,
    bannerAlt: undefined,
    phone: undefined,
    whatsappNumber: undefined,
    email: undefined,
    socialLinks: undefined,
  });
});

it("rejects invalid contact, link and banner values without changing the row", async () => {
  const { admin } = await fixture();
  await admin.mutation(settings.saveAdmin, {
    data: { email: "keep@richtime.example" },
  });
  const before = await admin.query(settings.getAdmin, {});
  for (const invalid of [
    { email: "not-an-email" },
    { phone: "call-me" },
    { phone: "123" },
    { whatsappNumber: "https://wa.me/123" },
    { socialLinks: [{ label: "x", url: "http://facebook.com/x" }] },
    { socialLinks: [{ label: "   ", url: "https://facebook.com/x" }] },
    { socialLinks: [{ label: "x", url: "not a url" }] },
    { bannerTitle: "x".repeat(151) },
    {
      socialLinks: Array.from({ length: 21 }, (_, i) => ({
        label: "l" + i,
        url: "https://example.com/" + i,
      })),
    },
    {
      bannerImage: {
        ...bannerImage,
        secureUrl: "http://res.cloudinary.com/fixture/banner.webp",
      },
    },
  ]) {
    await expect(
      admin.mutation(settings.saveAdmin, { data: invalid }),
    ).rejects.toThrow();
  }
  expect(await admin.query(settings.getAdmin, {})).toEqual(before);
});

it("fails closed on a duplicate singleton settings row", async () => {
  const { t, admin } = await fixture();
  await admin.mutation(settings.saveAdmin, {
    data: { email: "one@richtime.example" },
  });
  await t.run(({ db }) =>
    db.insert("siteSettings", {
      key: "site",
      updatedAt: 1,
      email: "two@richtime.example",
    }),
  );
  await expect(
    admin.mutation(settings.saveAdmin, { data: {} }),
  ).rejects.toThrow("DUPLICATE_SETTINGS");
});

it("guards stale revisions and binds verified banner assets only", async () => {
  const { t, admin, ownerId } = await fixture();
  const assetId = await t.run(({ db }) =>
    db.insert("mediaAssets", {
      ownerUserId: ownerId,
      ticketId: "banner-1",
      publicId: "fixture/banner-1",
      secureUrl:
        "https://res.cloudinary.com/fixture/image/upload/v1/banner-1.webp",
      cloudName: "fixture",
      environment: "fixture",
      folder: "fixture",
      assetType: "banner",
      purpose: "upload",
      status: "verified",
      referenceCount: 0,
      authorizationExpiresAt: 1,
      signatureExpiresAt: 1,
      signatureIssuedAt: 0,
      providerAssetId: "provider-banner-1",
      providerVersion: 1,
      width: 1600,
      height: 500,
      bytes: 90000,
      format: "webp",
      attemptCount: 0,
      createdAt: 0,
      updatedAt: 0,
    }),
  );
  const saved = await admin.mutation(settings.saveAdmin, {
    data: { bannerTitle: "بنر" },
    expectedUpdatedAt: null,
    bannerAssetId: assetId,
    bannerAlt: "  غلاف المتجر  ",
  });
  const row = await admin.query(settings.getAdmin, {});
  expect(row).toMatchObject({
    id: saved.id,
    updatedAt: saved.updatedAt,
    bannerAssetId: assetId,
    bannerImage: {
      publicId: "fixture/banner-1",
      secureUrl:
        "https://res.cloudinary.com/fixture/image/upload/v1/banner-1.webp",
      width: 1600,
      height: 500,
      alt: "غلاف المتجر",
    },
  });
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: { bannerTitle: "أحدث" },
      expectedUpdatedAt: 0,
    }),
  ).rejects.toThrow("STALE_SETTINGS");
  expect((await admin.query(settings.getAdmin, {}))?.bannerTitle).toBe("بنر");

  const otherId = await t.run(({ db }) =>
    db.insert("users", { googleId: "synthetic-foreign", emailVerified: true }),
  );
  const foreignId = await t.run(({ db }) =>
    db.insert("mediaAssets", {
      ownerUserId: otherId,
      ticketId: "banner-2",
      publicId: "fixture/banner-2",
      secureUrl:
        "https://res.cloudinary.com/fixture/image/upload/v1/banner-2.webp",
      cloudName: "fixture",
      environment: "fixture",
      folder: "fixture",
      assetType: "banner",
      purpose: "upload",
      status: "verified",
      referenceCount: 0,
      authorizationExpiresAt: 1,
      signatureExpiresAt: 1,
      signatureIssuedAt: 0,
      providerAssetId: "provider-banner-2",
      providerVersion: 1,
      width: 1600,
      height: 500,
      bytes: 90000,
      format: "webp",
      attemptCount: 0,
      createdAt: 0,
      updatedAt: 0,
    }),
  );
  const current = await admin.query(settings.getAdmin, {});
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: {},
      expectedUpdatedAt: current?.updatedAt,
      bannerAssetId: foreignId,
    }),
  ).rejects.toThrow("MEDIA_ASSET_NOT_ATTACHABLE");

  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: current?.updatedAt,
    bannerAssetId: null,
  });
  expect(
    (await admin.query(settings.getAdmin, {}))?.bannerImage,
  ).toBeUndefined();
});
