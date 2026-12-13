import { convexToJson } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, DatabaseWriter } from "./_generated/server";
import { validForPublication } from "./validation";

type Summary = Doc<"productSummaries">;
type Grant = Doc<"publicationGrants">;
type Projection = Omit<Summary, "_id" | "_creationTime" | "grantId">;

export function summaryFor(
  db: Pick<DatabaseReader, "query">,
  id: Id<"products">,
) {
  return db
    .query("productSummaries")
    .withIndex("by_product", (q) => q.eq("productId", id))
    .unique();
}

function grants(db: DatabaseReader, id: Id<"products">) {
  return db
    .query("publicationGrants")
    .withIndex("by_product", (q) => q.eq("productId", id));
}

export function grantFor(db: DatabaseReader, id: Id<"products">) {
  return grants(db, id).unique();
}

export async function liveGrant(db: DatabaseReader, id: Id<"products">) {
  const rows = await grants(db, id).take(2);
  return rows.length === 1 ? rows[0] : null;
}

function projection(p: Doc<"products">): Projection {
  const image = p.images.find((i) => i.isPrimary);
  return {
    productId: p._id,
    categoryId: p.categoryId,
    productCreationTime: p._creationTime,
    normalizedName: p.normalizedName,
    isPublished: p.isPublished,
    name: p.name,
    slug: p.slug,
    price: p.price,
    oldPrice: p.oldPrice,
    available: p.stock > 0,
    isOffer: p.isOffer,
    thumbnailUrl: image?.thumbnailUrl ?? image?.secureUrl,
    imageAlt: image?.alt,
  };
}

function projectionText(row: Summary | Projection) {
  const fields: Projection &
    Partial<Pick<Summary, "_id" | "_creationTime" | "grantId">> = { ...row };
  delete fields._id;
  delete fields._creationTime;
  delete fields.grantId;
  return JSON.stringify(convexToJson(fields));
}

async function digest(text: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function bound(s: Summary, g: Grant | null, hash: string) {
  return (
    g !== null &&
    s.grantId === g._id &&
    g.summaryId === s._id &&
    g.productId === s.productId &&
    g.digest === hash
  );
}

export async function granted(s: Summary, g: Grant | null) {
  return !!g && bound(s, g, await digest(projectionText(s)));
}

async function expected(p: Doc<"products">) {
  const body = projection(p);
  const text = projectionText(body);
  const hash =
    p.isPublished && validForPublication(p) ? await digest(text) : null;
  return { body, text, hash };
}

function matches(
  s: Summary | null,
  g: Grant | null,
  { text, hash }: Awaited<ReturnType<typeof expected>>,
) {
  return (
    s !== null &&
    projectionText(s) === text &&
    (hash === null ? !s.grantId && !g : bound(s, g, hash))
  );
}

export async function matchesSource(
  p: Doc<"products">,
  s: Summary | null,
  g: Grant | null,
) {
  return matches(s, g, await expected(p));
}

export async function synchronize(
  db: DatabaseWriter,
  id: Id<"products">,
  createMissing = true,
) {
  // Find the live grant by product, never by a possibly stale summary pointer.
  const [p, s, g] = await Promise.all([
    db.get("products", id),
    summaryFor(db, id),
    grantFor(db, id),
  ]);
  if (!p || (!s && !createMissing)) {
    if (g) await db.delete("publicationGrants", g._id);
    if (s) await db.delete("productSummaries", s._id);
    return;
  }
  const target = await expected(p);
  if (matches(s, g, target)) return;
  if (g) await db.delete("publicationGrants", g._id);
  const summaryId =
    s?._id ?? (await db.insert("productSummaries", target.body));
  const grantId =
    target.hash === null
      ? undefined
      : await db.insert("publicationGrants", {
          productId: id,
          summaryId,
          digest: target.hash,
        });
  if (s)
    await db.replace("productSummaries", summaryId, {
      ...target.body,
      grantId,
    });
  else if (grantId) await db.patch("productSummaries", summaryId, { grantId });
}
