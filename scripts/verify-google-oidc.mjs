/* global fetch */
import { Buffer } from "node:buffer";
import console from "node:console";
import { createPublicKey, createVerify } from "node:crypto";
import { readFile } from "node:fs/promises";
import process from "node:process";
import { pathToFileURL } from "node:url";

export async function verifyGoogleOidcToken({
  audience,
  tokenFile,
  readToken = readFile,
  fetchJwks = fetch,
  makePublicKey = createPublicKey,
  makeVerifier = createVerify,
  now = () => Date.now(),
}) {
  const token = (await readToken(tokenFile, "utf8")).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("ملف الرمز لا يحتوي ID Token صالحًا.");
  }

  function decodeJson(value) {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  }

  const header = decodeJson(parts[0]);
  const claims = decodeJson(parts[1]);

  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("ID Token لا يستخدم توقيع Google RS256 المتوقع.");
  }

  const allowedIssuers = new Set([
    "https://accounts.google.com",
    "accounts.google.com",
  ]);
  if (!allowedIssuers.has(claims.iss)) {
    throw new Error("Issuer غير مطابق لـ Google.");
  }

  if (claims.aud !== audience) {
    throw new Error("Audience لا يطابق Google Web Client لهذا التطبيق.");
  }

  if (typeof claims.exp !== "number" || claims.exp * 1000 <= now()) {
    throw new Error("ID Token منتهي الصلاحية.");
  }

  if (claims.email_verified !== true) {
    throw new Error("حساب Google لا يثبت email_verified.");
  }

  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    throw new Error("ID Token لا يحتوي Google subject صالحًا.");
  }

  const jwksResponse = await fetchJwks(
    "https://www.googleapis.com/oauth2/v3/certs",
  );
  if (!jwksResponse.ok) {
    throw new Error("تعذّر جلب مفاتيح التوقيع الرسمية من Google.");
  }

  const jwks = await jwksResponse.json();
  const jwk = jwks.keys?.find(
    (key) => key.kty === "RSA" && key.kid === header.kid,
  );
  if (!jwk) {
    throw new Error("تعذّر مطابقة مفتاح التوقيع المعتمد لـ Google.");
  }

  const publicKey = makePublicKey({ key: jwk, format: "jwk" });
  const verifier = makeVerifier("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`, "utf8");
  if (!verifier.verify(publicKey, Buffer.from(parts[2], "base64url"))) {
    throw new Error("فشل التحقق من توقيع Google.");
  }

  return claims.sub;
}

async function main() {
  const args = new Map();
  for (let index = 2; index < process.argv.length; index += 2) {
    args.set(process.argv[index], process.argv[index + 1]);
  }

  const audience = args.get("--audience");
  const tokenFile = args.get("--token-file");

  if (!audience || !tokenFile) {
    console.error(
      "الاستخدام: node scripts/verify-google-oidc.mjs --audience <Google-Web-Client-ID> --token-file <local-id-token.txt>",
    );
    process.exit(2);
  }

  const subject = await verifyGoogleOidcToken({ audience, tokenFile });
  process.stdout.write(subject);
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  await main();
}
