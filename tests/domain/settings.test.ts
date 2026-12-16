import { convexTest } from "convex-test";
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");
const settings = api.settings;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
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
  const { t, admin, ownerId } = await fixture();
  await expect(
    admin.mutation(settings.saveAdmin, { data: { bannerImage } }),
  ).rejects.toThrow("MEDIA_ASSET_NOT_ATTACHABLE");
  const assetId = await bannerAsset(t, ownerId, 91);
  const id = await admin.mutation(settings.saveAdmin, {
    bannerAssetId: assetId,
    bannerAlt: bannerImage.alt,
    data: {
      bannerTitle: "  عروض اليوم  ",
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
    bannerImageUrl: (await t.run(({ db }) => db.get("mediaAssets", assetId)))
      ?.secureUrl,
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

async function bannerAsset(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  ownerId: Awaited<ReturnType<typeof fixture>>["ownerId"],
  serial: number,
) {
  return t.run(({ db }) =>
    db.insert("mediaAssets", {
      ownerUserId: ownerId,
      ticketId: "banner-" + serial,
      publicId: "fixture/banner-" + serial,
      secureUrl:
        "https://res.cloudinary.com/fixture/image/upload/v1/banner-" +
        serial +
        ".webp",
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
      providerAssetId: "provider-banner-" + serial,
      providerVersion: 1,
      width: 1600,
      height: 500,
      bytes: 90000 + serial,
      format: "webp",
      attemptCount: 0,
      createdAt: 0,
      updatedAt: 0,
    }),
  );
}

it("keeps public settings consistent and exposes only approved fields", async () => {
  const { t, admin, ownerId } = await fixture();
  const assetId = await bannerAsset(t, ownerId, 11);
  await admin.mutation(api.media.reserveAttachment, {
    assetId,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: {
      bannerTitle: "غلاف",
      phone: "+20 100 123 4567",
      whatsappNumber: "01001234567",
      email: "shop@richtime.example",
      socialLinks: [{ label: "فيسبوك", url: "https://facebook.com/richtime" }],
    },
    expectedUpdatedAt: null,
    bannerAssetId: assetId,
    bannerAlt: "غلاف المتجر",
  });
  const pub = await t.query(settings.getPublic, {});
  expect(pub).toEqual({
    bannerTitle: "غلاف",
    bannerImageUrl:
      "https://res.cloudinary.com/fixture/image/upload/v1/banner-11.webp",
    bannerAlt: "غلاف المتجر",
    phone: "+20 100 123 4567",
    whatsappNumber: "01001234567",
    email: "shop@richtime.example",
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
  const beforeSecond = await admin.query(settings.getAdmin, {});
  await admin.mutation(settings.saveAdmin, {
    data: {
      bannerTitle: "غلاف محدث",
      bannerImage: beforeSecond?.bannerImage,
      phone: beforeSecond?.phone,
      whatsappNumber: beforeSecond?.whatsappNumber,
      email: beforeSecond?.email,
      socialLinks: beforeSecond?.socialLinks,
    },
    expectedUpdatedAt: beforeSecond?.updatedAt,
  });
  expect(await t.query(settings.getPublic, {})).toMatchObject({
    bannerTitle: "غلاف محدث",
    bannerImageUrl:
      "https://res.cloudinary.com/fixture/image/upload/v1/banner-11.webp",
  });
});

it("never replaces the published banner on failed saves and protects references", async () => {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "fixture");
  vi.stubEnv("CLOUDINARY_UPLOAD_FOLDER", "fixture");
  vi.stubEnv("CLOUDINARY_API_KEY", "unused");
  vi.stubEnv("CLOUDINARY_API_SECRET", "unused");
  const { t, admin, ownerId } = await fixture();
  const current = await bannerAsset(t, ownerId, 21);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: current,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: { bannerTitle: "الأصلي" },
    expectedUpdatedAt: null,
    bannerAssetId: current,
  });
  const published = await t.query(settings.getPublic, {});
  const read = (id: typeof current) =>
    t.run(({ db }) => db.get("mediaAssets", id));

  const next = await bannerAsset(t, ownerId, 22);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: next,
    referenceType: "settings",
    referenceId: "site",
  });
  const revision = (await admin.query(settings.getAdmin, {}))?.updatedAt;
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: { email: "not-an-email" },
      expectedUpdatedAt: revision,
      bannerAssetId: next,
    }),
  ).rejects.toThrow("INVALID_EMAIL");
  expect(await t.query(settings.getPublic, {})).toEqual(published);
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: {},
      expectedUpdatedAt: 0,
      bannerAssetId: next,
    }),
  ).rejects.toThrow("STALE_SETTINGS");
  expect(await t.query(settings.getPublic, {})).toEqual(published);
  expect(await read(current)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });
  await expect(
    admin.mutation(api.media.requestDeletion, {
      publicId: "fixture/banner-21",
    }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");

  // Successful replacement releases the old asset only afterwards.
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: revision,
    bannerAssetId: next,
  });
  expect((await t.query(settings.getPublic, {}))?.bannerImageUrl).toBe(
    "https://res.cloudinary.com/fixture/image/upload/v1/banner-22.webp",
  );
  await admin.mutation(api.media.releaseAttachment, { assetId: current });
  expect(await read(current)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
  // The published replacement stays protected until the banner is removed.
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: next }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  const removalRevision = (await admin.query(settings.getAdmin, {}))?.updatedAt;
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: removalRevision,
    bannerAssetId: null,
  });
  await admin.mutation(api.media.releaseAttachment, { assetId: next });
  expect(await read(next)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });

  // Abandoned reservation cleanup returns the asset to a clean state.
  const abandoned = await bannerAsset(t, ownerId, 23);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: abandoned,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(api.media.releaseAttachment, { assetId: abandoned });
  expect(await read(abandoned)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
});

it("server refuses to release the published banner until replaced or removed", async () => {
  const { t, admin, ownerId } = await fixture();
  const read = (id: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.run(({ db }) => db.get("mediaAssets", id));
  const a = await bannerAsset(t, ownerId, 31);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: a,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: { bannerTitle: "الأصلي" },
    expectedUpdatedAt: null,
    bannerAssetId: a,
  });
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: a }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  expect(await read(a)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });

  // Repeated metadata-only save must not disturb the reference.
  const row = await admin.query(settings.getAdmin, {});
  await admin.mutation(settings.saveAdmin, {
    data: {
      bannerTitle: "محدث",
      bannerImage: row?.bannerImage,
      phone: row?.phone,
      whatsappNumber: row?.whatsappNumber,
      email: row?.email,
      socialLinks: row?.socialLinks,
    },
    expectedUpdatedAt: row?.updatedAt,
  });
  expect(await read(a)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: a }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");

  // Failed save leaves protection intact.
  const revision = (await admin.query(settings.getAdmin, {}))?.updatedAt;
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: { email: "bad" },
      expectedUpdatedAt: revision,
    }),
  ).rejects.toThrow("INVALID_EMAIL");
  expect(await read(a)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });

  // Replacement frees the old asset only after the new save succeeds.
  const b = await bannerAsset(t, ownerId, 32);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: b,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: revision,
    bannerAssetId: b,
  });
  await admin.mutation(api.media.releaseAttachment, { assetId: a });
  expect(await read(a)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: b }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");

  // Removal frees the current asset.
  const currentRevision = (await admin.query(settings.getAdmin, {}))?.updatedAt;
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: currentRevision,
    bannerAssetId: null,
  });
  await admin.mutation(api.media.releaseAttachment, { assetId: b });
  expect(await read(b)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
});

const GRACE_MS = 24 * 60 * 60 * 1000;

function cloudinaryFixtureEnv() {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "fixture");
  vi.stubEnv("CLOUDINARY_UPLOAD_FOLDER", "fixture");
  vi.stubEnv("CLOUDINARY_API_KEY", "unused");
  vi.stubEnv("CLOUDINARY_API_SECRET", "unused");
}

it("queues replaced and removed banners for cleanup after the grace period", async () => {
  vi.useFakeTimers({ now: 2_000_000 });
  cloudinaryFixtureEnv();
  const { t, admin, ownerId } = await fixture();
  const read = (id: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.run(({ db }) => db.get("mediaAssets", id));
  const requests = (id: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.run(({ db }) =>
      db
        .query("mediaDeletionRequests")
        .withIndex("by_asset", (q) => q.eq("assetId", id))
        .take(5),
    );
  const cleanup = (assetId: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.mutation(internal.media.cleanupDetachedBanner, { assetId });

  const a = await bannerAsset(t, ownerId, 61);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: a,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: { bannerTitle: "الأصلي" },
    expectedUpdatedAt: null,
    bannerAssetId: a,
  });
  const b = await bannerAsset(t, ownerId, 62);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: b,
    referenceType: "settings",
    referenceId: "site",
  });
  const revision = (await admin.query(settings.getAdmin, {}))?.updatedAt;

  // Failed saves never detach the published banner nor queue a deletion.
  await expect(
    admin.mutation(settings.saveAdmin, {
      data: { email: "bad" },
      expectedUpdatedAt: revision,
      bannerAssetId: b,
    }),
  ).rejects.toThrow("INVALID_EMAIL");
  expect(await read(a)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });
  expect(await requests(a)).toHaveLength(0);

  // Successful replacement detaches the old banner; grace still applies.
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: revision,
    bannerAssetId: b,
  });
  expect(await read(a)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
  await cleanup(a);
  expect(await requests(a)).toHaveLength(0);

  vi.setSystemTime(Date.now() + GRACE_MS + 1);
  await cleanup(a);
  expect(await requests(a)).toHaveLength(1);
  expect(await read(a)).toMatchObject({
    status: "deleting",
    referenceCount: 0,
  });
  // Idempotent: a repeated run never enqueues a second request.
  await cleanup(a);
  expect(await requests(a)).toHaveLength(1);

  // Removal detaches the replacement through the same lifecycle.
  const removalRevision = (await admin.query(settings.getAdmin, {}))?.updatedAt;
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: removalRevision,
    bannerAssetId: null,
  });
  expect(await read(b)).toMatchObject({
    status: "verified",
    referenceCount: 0,
  });
  vi.setSystemTime(Date.now() + GRACE_MS + 1);
  await cleanup(b);
  expect(await requests(b)).toHaveLength(1);
});

it("protects reservations, the published banner and referenced assets", async () => {
  vi.useFakeTimers({ now: 3_000_000 });
  cloudinaryFixtureEnv();
  const { t, admin, ownerId } = await fixture();
  const read = (id: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.run(({ db }) => db.get("mediaAssets", id));
  const requests = (id: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.run(({ db }) =>
      db
        .query("mediaDeletionRequests")
        .withIndex("by_asset", (q) => q.eq("assetId", id))
        .take(5),
    );
  const cleanup = (assetId: Awaited<ReturnType<typeof bannerAsset>>) =>
    t.mutation(internal.media.cleanupDetachedBanner, { assetId });

  // The published banner is attached and stays protected even when due.
  const published = await bannerAsset(t, ownerId, 71);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: published,
    referenceType: "settings",
    referenceId: "site",
  });
  await admin.mutation(settings.saveAdmin, {
    data: {},
    expectedUpdatedAt: null,
    bannerAssetId: published,
  });
  vi.setSystemTime(Date.now() + GRACE_MS + 1);
  await cleanup(published);
  expect(await requests(published)).toHaveLength(0);
  expect(await read(published)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });

  // An active reservation that was never saved is also protected.
  const reserved = await bannerAsset(t, ownerId, 72);
  await admin.mutation(api.media.reserveAttachment, {
    assetId: reserved,
    referenceType: "settings",
    referenceId: "site",
  });
  await cleanup(reserved);
  expect(await requests(reserved)).toHaveLength(0);
  expect(await read(reserved)).toMatchObject({
    status: "attached",
    referenceCount: 1,
  });

  // Assets still referenced by settings by value are never deleted, even with
  // a stale zero reference count.
  const stale = await bannerAsset(t, ownerId, 73);
  await t.run(async ({ db }) => {
    const row = await db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .unique();
    if (!row) throw new Error("missing settings fixture");
    await db.patch(row._id, {
      bannerImage: {
        publicId: "fixture/banner-73",
        secureUrl:
          "https://res.cloudinary.com/fixture/image/upload/v1/banner-73.webp",
        width: 1600,
        height: 500,
        isPrimary: true,
        sortOrder: 0,
      },
    });
  });
  await cleanup(stale);
  expect(await requests(stale)).toHaveLength(0);
  expect(await read(stale)).toMatchObject({ status: "verified" });

  // Abandoned banner tickets follow the same grace period before cleanup.
  const ticket = await admin.mutation(api.media.authorizeUpload, {
    assetType: "banner",
    purpose: "upload",
  });
  const abandoned = ticket.ticketId;
  await cleanup(abandoned);
  expect(await requests(abandoned)).toHaveLength(0);
  expect(await read(abandoned)).toMatchObject({ status: "pending" });
  vi.setSystemTime(Date.now() + GRACE_MS + 1);
  await cleanup(abandoned);
  expect(await requests(abandoned)).toHaveLength(1);
  expect(await read(abandoned)).toMatchObject({
    status: "deleting",
    referenceCount: 0,
  });
});
