import { convexTest } from "convex-test";
import {
  mutationGeneric,
  type FunctionReference,
  type GenericSchema,
  type SchemaDefinition,
} from "convex/server";
import { v } from "convex/values";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import type { Id } from "../../convex/_generated/dataModel";

const modules = import.meta.glob("../../convex/**/*.ts");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

async function fixture() {
  vi.useFakeTimers();
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-owner");
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "fixture");
  vi.stubEnv("CLOUDINARY_UPLOAD_FOLDER", "fixture");
  vi.stubEnv("CLOUDINARY_API_KEY", "unused");
  vi.stubEnv("CLOUDINARY_API_SECRET", "unused");
  const network = vi.fn<typeof fetch>(async () => {
    throw Error("unexpected network");
  });
  vi.stubGlobal("fetch", network);
  const t = convexTest(schema, modules);
  const owner = await t.run(async ({ db }) => {
    await db.insert("catalogReadState", { stage: "compact" });
    return db.insert("users", {
      googleId: "synthetic-owner",
      emailVerified: true,
    });
  });
  // Use the installed Auth component's real session, refresh and sign-out handlers.
  // Only session creation is synthetic, with no external login or signing.
  const { default: core } = await vi.importActual<{
    default: {
      schema: SchemaDefinition<GenericSchema, boolean>;
      modules: Record<string, () => Promise<unknown>>;
    };
  }>("@convex-dev/auth/test");
  const auth = t.registerComponent<{
    public: {
      revokeSessions: FunctionReference<
        "mutation",
        "internal",
        { sessionIds: string[] },
        string[]
      >;
    };
    fixture: {
      seed: FunctionReference<"mutation", "internal", { hash: string }, string>;
    };
  }>("auth", core.schema, {
    ...core.modules,
    "../component/fixture.ts": async () => ({
      seed: mutationGeneric({
        args: { hash: v.string() },
        handler: async ({ db }, { hash }) => {
          const sessionId = await db.insert("sessions", {
            userId: owner,
            component: "authGoogle",
          });
          await db.insert("refreshTokens", {
            sessionId,
            hash,
            state: "issued",
          });
          return sessionId;
        },
      }),
    }),
  });
  const session = async () => {
    const refreshToken = crypto.randomUUID();
    const hash = Buffer.from(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(refreshToken),
      ),
    ).toString("hex");
    const subject = await t.run((ctx) =>
      ctx.runMutation(auth.fixture.seed, { hash }),
    );
    return {
      admin: t.withIdentity({ subject }),
      refreshToken,
      revoke: () =>
        t.run((ctx) =>
          ctx.runMutation(auth.public.revokeSessions, {
            sessionIds: [subject],
          }),
        ),
    };
  };
  const { admin, refreshToken } = await session();
  const issue = () =>
    admin.mutation(api.media.authorizeUpload, {
      assetType: "category",
      purpose: "upload",
    });
  const verified = async () => {
    const ticket = await issue();
    const publicId = ticket.publicId;
    const provider = {
      asset_id: "synthetic-" + ticket.ticketId,
      version: 1,
      public_id: publicId,
      folder: "fixture",
      type: "upload",
      resource_type: "image",
      format: "webp",
      width: 40,
      height: 30,
      bytes: 55,
      secure_url:
        "https://res.cloudinary.com/fixture/image/upload/v1/" +
        publicId +
        ".webp",
    };
    network.mockResolvedValueOnce(Response.json(provider));
    const { ticketId } = ticket;
    await admin.action(api.mediaNode.finalizeUpload, { ticketId, publicId });
    return {
      ticketId,
      provider,
      publicId,
      read: () => t.run(({ db }) => db.get("mediaAssets", ticketId)),
    };
  };
  const category = (name: string) =>
    t.mutation(internal.catalog.saveCategory, {
      data: { name, isActive: true, sortOrder: 0 },
    });
  const save = (
    id: Id<"categories">,
    imageAssetId?: Id<"mediaAssets"> | null,
    name = "Synthetic",
  ) =>
    admin.mutation(api.categories.saveAdmin, {
      id,
      imageAssetId,
      data: { name, isActive: true, sortOrder: 0 },
    });
  return {
    t,
    admin,
    refreshToken,
    session,
    owner,
    network,
    issue,
    verified,
    category,
    save,
  };
}
it("denies removed allowlist subjects, revoked sessions and expired refresh sessions", async () => {
  const { t, admin, refreshToken, session } = await fixture();
  const read = () => admin.query(api.categories.listAdmin, {});
  expect(await read()).toEqual([]);
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "different-owner");
  await expect(read()).rejects.toThrow("UNAUTHORIZED_ADMIN");
  await expect(
    admin.mutation(api.media.authorizeUpload, {
      assetType: "category",
      purpose: "upload",
    }),
  ).rejects.toThrow("UNAUTHORIZED_ADMIN");
  vi.stubEnv("RICHTIME_ADMIN_GOOGLE_SUB", "synthetic-owner");
  await t.mutation(api.auth.signOut, { refreshToken });
  await expect(read()).rejects.toThrow("UNAUTHENTICATED");
  const removed = await session();
  expect(await removed.revoke()).toHaveLength(1);
  await expect(
    removed.admin.mutation(api.settings.saveAdmin, { data: {} }),
  ).rejects.toThrow("UNAUTHENTICATED");
  expect(
    (
      await t.mutation(api.auth.refreshSession, {
        refreshToken: removed.refreshToken,
      })
    ).kind,
  ).toBe("noSession");
  const next = await session();
  expect(await next.admin.query(api.categories.listAdmin, {})).toEqual([]);
  vi.setSystemTime(Date.now() + 400 * 86400000);
  const result = await t.mutation(api.auth.refreshSession, {
    refreshToken: next.refreshToken,
  });
  expect(result.kind).toBe("noSession");
  await expect(next.admin.query(api.categories.listAdmin, {})).rejects.toThrow(
    "UNAUTHENTICATED",
  );
});
it("rejects unsafe external links and forged settings reservations", async () => {
  const { admin, verified } = await fixture();
  for (const url of [
    "javascript:void(0)",
    "http://fixture.invalid",
    "https://fake@fixture.invalid",
  ]) {
    await expect(
      admin.mutation(api.settings.saveAdmin, {
        data: { socialLinks: [{ label: "Fixture", url }] },
      }),
    ).rejects.toThrow();
  }
  const image = await verified();
  await expect(
    admin.mutation(api.media.reserveAttachment, {
      assetId: image.ticketId,
      referenceType: "settings",
      referenceId: "site",
    }),
  ).rejects.toThrow("MEDIA_ASSET_NOT_ATTACHABLE");
  expect((await image.read())?.referenceCount).toBe(0);
});
it("binds verified category assets and preserves other references across replacement and deletion", async () => {
  const { t, admin, verified, save, category } = await fixture();
  const a = await category("Alpha"),
    b = await category("Beta");
  const first = await verified(),
    second = await verified();
  await t.run(({ db }) =>
    db.patch(second.ticketId, {
      purpose: "replacement",
      replacementOf: first.ticketId,
    }),
  );
  await expect(
    admin.mutation(api.categories.saveAdmin, {
      id: a,
      data: {
        name: "Alpha",
        sortOrder: 0,
        isActive: true,
        ...{
          image: {
            publicId: first.publicId,
            secureUrl: "https://fixture.invalid/",
          },
        },
      },
    }),
  ).rejects.toThrow();
  await expect(
    admin.mutation(api.media.reserveAttachment, {
      assetId: first.ticketId,
      referenceType: "category",
      referenceId: a,
    }),
  ).rejects.toThrow("MEDIA_ASSET_NOT_ATTACHABLE");
  await save(a, first.ticketId, "Alpha");
  expect(
    (await t.query(api.categories.getBySlug, { slug: "alpha" }))?.imageUrl,
  ).toBe(first.provider.secure_url);
  await save(a, undefined, "Alpha");
  await save(b, first.ticketId, "Beta");
  await save(b, first.ticketId, "Beta");
  expect((await first.read())?.referenceCount).toBe(2);
  await expect(
    admin.mutation(api.media.releaseAttachment, { assetId: first.ticketId }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  await expect(save(a, second.ticketId, "")).rejects.toThrow();
  expect((await first.read())?.referenceCount).toBe(2);
  await save(a, second.ticketId, "Alpha");
  expect(await first.read()).toMatchObject({
    referenceCount: 1,
    referenceId: b,
    status: "attached",
  });
  await expect(
    admin.mutation(api.media.requestDeletion, { publicId: first.publicId }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  await admin.mutation(api.categories.deleteAdmin, { id: b });
  expect((await first.read())?.status).toBe("deleting");
  await save(a, null);
  expect((await second.read())?.status).toBe("deleting");
});
it("rejects unverified, foreign, cross-type and stale category assignments", async () => {
  const { t, save, category, issue, verified, owner } = await fixture();
  const id = await category("Synthetic");
  await expect(save(id, (await issue()).ticketId)).rejects.toThrow();
  const a = await verified();
  const foreign = await t.run(({ db }) =>
    db.insert("users", { googleId: "different", emailVerified: true }),
  );
  for (const patch of [
    { ownerUserId: foreign },
    { ownerUserId: owner, assetType: "product" as const },
    {
      assetType: "category" as const,
      purpose: "replacement" as const,
      replacementOf: "unknown",
    },
  ]) {
    await t.run(({ db }) => db.patch(a.ticketId, patch));
    await expect(save(id, a.ticketId)).rejects.toThrow();
  }
});
it("counts abandoned tickets and rejects late, consumed and replayed authorizations", async () => {
  const { t, admin, issue, verified, network } = await fixture();
  const a = await verified();
  const finalize = (ticketId: Id<"mediaAssets">, publicId: string) =>
    admin.action(api.mediaNode.finalizeUpload, { ticketId, publicId });
  await expect(finalize(a.ticketId, a.publicId)).rejects.toThrow(
    "MEDIA_TICKET_CONSUMED",
  );
  const pending = await issue();
  for (let n = 0; n < 8; n++)
    await admin.mutation(api.media.abandonUpload, {
      assetId: (await issue()).ticketId,
    });
  await expect(issue()).rejects.toThrow("MEDIA_RATE_LIMIT");
  vi.setSystemTime(pending.authorizationExpiresAt);
  await expect(finalize(pending.ticketId, pending.publicId)).rejects.toThrow(
    "MEDIA_TICKET_EXPIRED",
  );
  expect(network).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 1);
  const late = await issue();
  await admin.mutation(internal.media.beginFinalization, {
    ticketId: late.ticketId,
    publicId: late.publicId,
  });
  vi.setSystemTime(late.authorizationExpiresAt + 1);
  expect(
    await admin.mutation(internal.media.completeFinalization, {
      assetId: late.ticketId,
      providerPublicId: late.publicId,
      providerAssetId: "fixture",
      providerVersion: 1,
      bytes: 55,
      format: "webp",
      height: 30,
      width: 40,
      secureUrl: "https://fixture.invalid/",
    }),
  ).toBe(false);
  expect((await t.run(({ db }) => db.get(late.ticketId)))?.status).toBe(
    "expired",
  );
});
it.each([
  "asset_id",
  "version",
  "public_id",
  "resource_type",
  "type",
  "missing",
  "unbound",
  "changed",
  "success",
])(
  "checks provider identity and local references before deletion (%s)",
  async (mode) => {
    const { admin, t, verified, network } = await fixture();
    const a = await verified();
    const { ticketId, publicId, provider } = a;
    const asset = await a.read();
    await admin.mutation(api.media.requestDeletion, { publicId });
    expect(await t.query(internal.media.listDeletionRequests, {})).toHaveLength(
      0,
    );
    vi.setSystemTime(asset!.signatureExpiresAt + 1);
    const [request] = await t.query(internal.media.listDeletionRequests, {});
    const requestId = request!._id;
    if (mode === "unbound")
      await t.run(({ db }) =>
        db.patch(ticketId, { providerAssetId: undefined }),
      );
    network.mockClear();
    network.mockImplementationOnce(async () => {
      if (mode === "changed")
        await t.run(({ db }) => db.patch(ticketId, { referenceCount: 1 }));
      if (mode === "missing") return new Response(null, { status: 404 });
      return Response.json({ ...provider, [mode]: "different" });
    });
    network.mockResolvedValueOnce(Response.json({ result: "ok" }));
    await t.action(internal.mediaNode.processDeletionRequests, { requestId });
    const writes = network.mock.calls.filter(
      ([, init]) => init?.method === "POST",
    );
    if (mode === "success") {
      expect(writes).toHaveLength(1);
      const form = new URLSearchParams(String(writes[0]![1]!.body));
      expect(form.get("asset_id")).toBe(provider.asset_id);
      expect(form.has("public_id")).toBe(false);
      expect((await a.read())?.status).toBe("deleted");
    } else {
      expect(writes).toHaveLength(0);
      expect((await a.read())?.status).toBe("deleting");
      expect(await t.run(({ db }) => db.get(requestId))).toMatchObject({
        retryCount: 1,
        status: "pending",
      });
    }
  },
);
it("refuses deletion after a stale ledger hides an inactive category or a legacy product reference", async () => {
  const { t, admin, verified, network, category } = await fixture();
  const a = await verified();
  const id = await category("Legacy");
  const image = {
    publicId: a.publicId,
    secureUrl: a.provider.secure_url,
    width: 40,
    height: 30,
    sortOrder: 0,
    isPrimary: true,
  };
  await t.run(({ db }) => db.patch(id, { image, isActive: false }));
  await expect(
    admin.mutation(api.media.requestDeletion, { publicId: a.publicId }),
  ).rejects.toThrow("MEDIA_ASSET_REFERENCED");
  await t.run(async ({ db }) => {
    await db.patch(id, { image: undefined });
    for (let i = 0; i < 65; i++)
      await db.insert("products", {
        categoryId: id,
        slug: "item-" + i,
        name: "Synthetic",
        normalizedName: "synthetic",
        description: "",
        colors: [],
        price: 100,
        stock: 1,
        isActive: false,
        isPublished: false,
        isOffer: false,
        images: i === 64 ? [image] : [],
        createdAt: i,
        updatedAt: i,
      });
  });
  await admin.mutation(api.media.requestDeletion, { publicId: a.publicId });
  vi.setSystemTime((await a.read())!.signatureExpiresAt + 1);
  network.mockClear();
  await t.action(internal.mediaNode.processDeletionRequests, {});
  expect(network).not.toHaveBeenCalled();
  expect((await a.read())?.status).toBe("deleting");
  expect(
    (await t.run(({ db }) => db.query("mediaDeletionRequests").first()))
      ?.lastErrorCode,
  ).toBe("MEDIA_REFERENCE_CHECK_FAILED");
});
