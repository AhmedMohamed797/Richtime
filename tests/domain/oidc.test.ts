import { Buffer } from "node:buffer";
import { describe, expect, it, vi } from "vitest";

import { verifyGoogleOidcToken } from "../../scripts/verify-google-oidc.mjs";

function encodeJson(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function syntheticToken(claims: Record<string, unknown>) {
  const header = encodeJson({ alg: "RS256", kid: "fixture-key" });
  const body = encodeJson(claims);
  return `${header}.${body}.${Buffer.from("fixture-signature").toString("base64url")}`;
}

function validClaims(overrides: Record<string, unknown> = {}) {
  return {
    iss: "https://accounts.google.com",
    aud: "synthetic-google-client",
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: true,
    sub: "synthetic-google-subject",
    ...overrides,
  };
}

function dependencies(signatureValid = true) {
  const fetchJwks = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      keys: [
        {
          kty: "RSA",
          kid: "fixture-key",
        },
      ],
    }),
  }));
  const makePublicKey = vi.fn(() => "synthetic-public-key");
  const makeVerifier = vi.fn(() => ({
    update: vi.fn(),
    verify: vi.fn(() => signatureValid),
  }));
  return { fetchJwks, makePublicKey, makeVerifier };
}

describe("Google OIDC verification runtime", () => {
  it("awaits Promise-based file reading and returns the synthetic subject", async () => {
    const readToken = vi.fn(async () => syntheticToken(validClaims()));
    const deps = dependencies();

    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "synthetic-local-token",
        readToken,
        fetchJwks: deps.fetchJwks,
        makePublicKey: deps.makePublicKey,
        makeVerifier: deps.makeVerifier,
        now: () => Date.now(),
      }),
    ).resolves.toBe("synthetic-google-subject");

    expect(readToken).toHaveBeenCalledWith("synthetic-local-token", "utf8");
  });

  it("rejects an invalid issuer and does not fetch keys", async () => {
    const deps = dependencies();
    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "fixture",
        readToken: vi.fn(async () =>
          syntheticToken(validClaims({ iss: "https://invalid.example" })),
        ),
        fetchJwks: deps.fetchJwks,
        makePublicKey: deps.makePublicKey,
        makeVerifier: deps.makeVerifier,
        now: () => Date.now(),
      }),
    ).rejects.toThrow("Issuer غير مطابق");
    expect(deps.fetchJwks).not.toHaveBeenCalled();
  });

  it("rejects mismatched audience", async () => {
    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "fixture",
        readToken: vi.fn(async () =>
          syntheticToken(validClaims({ aud: "other-client" })),
        ),
        fetchJwks: dependencies().fetchJwks,
        makePublicKey: dependencies().makePublicKey,
        makeVerifier: dependencies().makeVerifier,
        now: () => Date.now(),
      }),
    ).rejects.toThrow("Audience");
  });

  it("rejects expired and unverified identities", async () => {
    const deps = dependencies();
    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "fixture",
        readToken: vi.fn(async () => syntheticToken(validClaims({ exp: 1 }))),
        ...deps,
        now: () => Date.now(),
      }),
    ).rejects.toThrow("منتهي الصلاحية");

    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "fixture",
        readToken: vi.fn(async () =>
          syntheticToken(validClaims({ email_verified: false })),
        ),
        ...deps,
        now: () => Date.now(),
      }),
    ).rejects.toThrow("email_verified");
  });

  it("rejects an invalid cryptographic signature", async () => {
    const deps = dependencies(false);
    await expect(
      verifyGoogleOidcToken({
        audience: "synthetic-google-client",
        tokenFile: "fixture",
        readToken: vi.fn(async () => syntheticToken(validClaims())),
        fetchJwks: deps.fetchJwks,
        makePublicKey: deps.makePublicKey,
        makeVerifier: deps.makeVerifier,
        now: () => Date.now(),
      }),
    ).rejects.toThrow("توقيع Google");
  });
});
