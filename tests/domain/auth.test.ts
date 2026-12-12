import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { api, internal } from "../../convex/_generated/api";
import { authorizedGoogleProfile } from "../../convex/authz";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";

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

  it("returns no application user for an anonymous direct query", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.users.getCurrentUser, {})).resolves.toBeNull();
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
});
