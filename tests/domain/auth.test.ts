import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { api, internal } from "../../convex/_generated/api";
import { authorizedGoogleProfile } from "../../convex/authz";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { requireAdmin } from "../../convex/authz";
import type { Id } from "../../convex/_generated/dataModel";
import type { QueryCtx } from "../../convex/_generated/server";

const modules = import.meta.glob("../../convex/**/*.ts");

describe("Google administrator authorization", () => {
  it("fails closed when the administrator subject is missing", () => {
    expect(
      authorizedGoogleProfile(
        { id: "google-subject", emailVerified: true },
        undefined,
      ),
    ).toEqual({ allowed: false, code: "ADMIN_NOT_CONFIGURED" });
  });

  it("rejects an authenticated identity with an unverified or mismatched Google subject", () => {
    expect(
      authorizedGoogleProfile(
        { id: "other-google-subject", emailVerified: true },
        "approved-google-subject",
      ),
    ).toEqual({ allowed: false, code: "UNAUTHORIZED_ADMIN" });
    expect(
      authorizedGoogleProfile(
        { id: "approved-google-subject", emailVerified: false },
        "approved-google-subject",
      ),
    ).toEqual({ allowed: false, code: "UNAUTHORIZED_ADMIN" });
  });

  it("allows only the verified approved Google subject", () => {
    expect(
      authorizedGoogleProfile(
        { id: "approved-google-subject", emailVerified: true },
        " approved-google-subject ",
      ),
    ).toEqual({ allowed: true, subject: "approved-google-subject" });
  });

  it("defines the verified Google profile validator shape", () => {
    expect(vGoogleProfile.kind).toBe("object");
  });

  it("returns fail-closed administrator status for an anonymous query", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.users.getAdminStatus, {})).resolves.toEqual({
      status: "ADMIN_NOT_CONFIGURED",
    });
  });

  it("rejects Google user creation when administrator configuration is missing", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(internal.users.createUserGoogle, {
        method: {
          name: "google",
          profile: {
            id: "approved-google-subject",
            email: "admin@example.invalid",
            emailVerified: true,
            name: "Fixture Admin",
          },
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects the previous administrator in requireAdmin after subject replacement", async () => {
    const oldSubject = "synthetic-old-administrator";
    const replacementSubject = "synthetic-replacement-administrator";
    const oldUserId = "old-user-id" as Id<"users">;
    const originalSubject = process.env.RICHTIME_ADMIN_GOOGLE_SUB;
    process.env.RICHTIME_ADMIN_GOOGLE_SUB = replacementSubject;

    const ctx = {
      auth: {
        getUserIdentity: async () => ({ subject: "synthetic-session-id" }),
      },
      runQuery: async () => ({ userId: oldUserId }),
      db: {
        get: async () =>
          ({
            _id: oldUserId,
            googleId: oldSubject,
            emailVerified: true,
          }) as never,
      },
    } as unknown as QueryCtx;

    try {
      await expect(requireAdmin(ctx)).rejects.toMatchObject({
        data: { code: "UNAUTHORIZED_ADMIN" },
      });
    } finally {
      if (originalSubject === undefined) {
        delete process.env.RICHTIME_ADMIN_GOOGLE_SUB;
      } else {
        process.env.RICHTIME_ADMIN_GOOGLE_SUB = originalSubject;
      }
    }
  });
});
