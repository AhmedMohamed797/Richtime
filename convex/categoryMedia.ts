import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, MutationCtx } from "./_generated/server";
import { enqueueDeletion, verifiedImage } from "./media";

type Reader = Pick<DatabaseReader, "query">;
type Asset = Doc<"mediaAssets">;
type Category = Doc<"categories">;

function deny(): never {
  throw new ConvexError({ code: "MEDIA_ASSET_NOT_ATTACHABLE" });
}

function lookup(db: Reader, publicId: string) {
  return db
    .query("mediaAssets")
    .withIndex("by_public_id", (q) => q.eq("publicId", publicId))
    .unique();
}

// Existing category documents are the membership list. The ledger points
// to one member and counts all members, including inactive categories.
function members(rows: Category[], asset: Asset) {
  const refs = rows.filter((c) => c.image?.publicId === asset.publicId);
  if (
    refs.length !== asset.referenceCount ||
    refs.some((c) => c.image?.secureUrl !== asset.secureUrl)
  )
    deny();
  if (
    refs.length
      ? asset.status !== "attached" ||
        asset.referenceType !== "category" ||
        !refs.some((c) => c._id === asset.referenceId)
      : asset.status !== "verified" ||
        asset.referenceType !== undefined ||
        asset.referenceId !== undefined
  )
    deny();
  return refs.map((c) => c._id);
}

export async function publicCategoryImage(db: Reader, category: Category) {
  if (!category.image) return;
  const rows = await db
    .query("mediaAssets")
    .withIndex("by_public_id", (q) =>
      q.eq("publicId", category.image!.publicId),
    )
    .take(2);
  const asset = rows[0];
  if (
    rows.length !== 1 ||
    !asset ||
    asset.assetType !== "category" ||
    asset.status !== "attached" ||
    asset.referenceType !== "category" ||
    !asset.referenceId ||
    asset.referenceCount < 1 ||
    (asset.referenceCount === 1 && asset.referenceId !== category._id) ||
    category.image.secureUrl !== asset.secureUrl
  )
    return;
  try {
    return verifiedImage(asset, asset.ownerUserId, "category").secureUrl;
  } catch {
    return;
  }
}

export async function changeCategoryImage(
  ctx: Pick<MutationCtx, "db" | "scheduler">,
  owner: Id<"users">,
  id: Id<"categories">,
  nextId: Id<"mediaAssets"> | null | undefined,
) {
  const { db } = ctx;
  const category = await db.get("categories", id);
  if (!category)
    throw new ConvexError({ code: "NOT_FOUND", field: "category" });
  if (nextId === undefined) return category.image;
  if (!category.image && nextId === null) return;
  const rows = await db.query("categories").take(101);
  if (rows.length > 100) deny();
  const previous = category.image
    ? await lookup(db, category.image.publicId)
    : null;
  if (category.image && !previous) deny();
  const next = nextId ? await db.get("mediaAssets", nextId) : null;
  if (nextId && !next) deny();
  if (previous) {
    verifiedImage(previous, owner, "category");
    const refs = members(rows, previous);
    if (previous._id === nextId) return category.image;
    const remaining = refs.filter((r) => r !== id);
    if (remaining.length) {
      await db.patch(previous._id, {
        referenceCount: remaining.length,
        referenceId: remaining[0],
        updatedAt: Date.now(),
      });
    } else await enqueueDeletion(ctx, previous);
  }
  if (!next) return;
  const { width, height, secureUrl } = verifiedImage(next, owner, "category");
  if (
    (await lookup(db, next.publicId))?._id !== nextId ||
    (await db
      .query("mediaDeletionRequests")
      .withIndex("by_asset", (q) => q.eq("assetId", next._id))
      .first())
  )
    deny();
  const refs = members(rows, next);
  if (
    !refs.length &&
    next.purpose === "replacement" &&
    (!previous ||
      (next.replacementOf !== previous._id &&
        next.replacementOf !== previous.publicId))
  )
    deny();
  await db.patch(next._id, {
    status: "attached",
    referenceType: "category",
    referenceId: refs[0] ?? id,
    referenceCount: refs.length + 1,
    updatedAt: Date.now(),
  });
  return {
    publicId: next.publicId,
    secureUrl,
    width,
    height,
    isPrimary: true,
    sortOrder: 0,
  };
}
