export type VerifyGoogleOidcOptions = {
  audience: string;
  tokenFile: string;
  readToken?: (path: string, encoding: "utf8") => Promise<string>;
  fetchJwks?: (url: string) => Promise<{
    ok: boolean;
    json: () => Promise<{ keys?: unknown[] }>;
  }>;
  makePublicKey?: (value: unknown) => unknown;
  makeVerifier?: (algorithm: string) => {
    update: (value: string, encoding: "utf8") => unknown;
    verify: (key: unknown, signature: Buffer) => boolean;
  };
  now?: () => number;
};

export function verifyGoogleOidcToken(
  options: VerifyGoogleOidcOptions,
): Promise<string>;
