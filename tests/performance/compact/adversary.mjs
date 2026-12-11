// Copied only to convex/compactAdversary.js in the disposable compact backend.
import { ConvexError, getDocumentSize, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { productFields } from "./fields";

const product = v.id("products");
const summaries = "productSummaries";
const grants = "publicationGrants";
const owned = (doc) => doc?.slug?.startsWith("write-probe-");
const body = (doc) => {
  const { _id, _creationTime, ...data } = doc;
  if (!_id || !Number.isFinite(_creationTime)) throw Error("Not a snapshot");
  return data;
};
async function ownProduct(ctx, id) {
  const p = await ctx.db.get("products", id);
  if (!owned(p)) throw Error("Expected a write-probe source");
  return p;
}
async function records(ctx, id) {
  const [pair] = await ctx.runQuery(internal.compactFixture.records, {
    ids: [id],
  });
  return pair;
}
async function publishedPair(ctx, id) {
  const { summary, grant } = await records(ctx, id);
  if (
    !summary ||
    !grant ||
    summary.productId !== id ||
    grant.productId !== id ||
    grant.summaryId !== summary._id ||
    summary.grantId !== grant._id
  )
    throw Error("Expected a bound public snapshot");
  return { summary, grant };
}

export const replay = internalMutation({
  args: { id: product, snapshot: v.any() },
  handler: async (ctx, { id, snapshot }) => {
    await ownProduct(ctx, id);
    if (snapshot?.productId !== id || getDocumentSize(snapshot) > 16_384)
      throw Error("Invalid write-probe snapshot");
    const row = await ctx.db.get(summaries, snapshot._id);
    if (row?.productId !== id || row._creationTime !== snapshot._creationTime)
      throw Error("Replay must preserve the original summary identity");
    await ctx.db.replace(summaries, row._id, body(snapshot));
    return row._id;
  },
});

export const abortSave = internalMutation({
  args: { id: product },
  handler: async (ctx, { id }) => {
    const p = await ownProduct(ctx, id);
    const { summary, grant } = await publishedPair(ctx, id);
    const data = Object.fromEntries(
      Object.keys(productFields)
        .filter((k) => p[k] !== undefined)
        .map((k) => [k, p[k]]),
    );
    await ctx.runMutation(internal.catalog.saveProduct, {
      id,
      data: { ...data, isActive: false },
    });
    const staged = await ctx.db.get("products", id);
    const after = await records(ctx, id);
    if (
      !staged ||
      staged.isActive ||
      staged.isPublished ||
      after.summary?._id !== summary._id ||
      after.summary.grantId !== undefined ||
      after.grant !== null ||
      (await ctx.db.get(grants, grant._id)) !== null
    )
      throw Error("Nested save did not stage both source and revocation");
    throw new ConvexError({ code: "WRITE_PROBE_ABORT_AFTER_SYNC" });
  },
});

// Hold only an owned category. Do not schedule workers or revoke any grant:
// this makes checking the live category independently of the grant observable.
export const gate = internalMutation({
  args: {
    id: v.id("categories"),
    mode: v.union(
      v.literal("open"),
      v.literal("inactive"),
      v.literal("pending"),
    ),
  },
  handler: async (ctx, { id, mode }) => {
    if (!owned(await ctx.db.get("categories", id)))
      throw Error("Expected a write-probe category");
    await ctx.db.patch("categories", id, {
      isActive: mode !== "inactive",
      syncCursor: mode === "pending" ? null : undefined,
    });
  },
});

// Rebuild just one valid row per call. The driver uses separate transactions
// newest-source first, so the physical order provably opposes the source order.
export const reconstruct = internalMutation({
  args: { id: product },
  handler: async (ctx, { id }) => {
    await ownProduct(ctx, id);
    const { summary, grant } = await publishedPair(ctx, id);
    await ctx.db.delete(summaries, summary._id);
    const summaryId = await ctx.db.insert(summaries, body(summary));
    await ctx.db.patch(grants, grant._id, { summaryId });
    return summaryId;
  },
});

// Convex cannot insert a caller-selected _id after deletion. Within ONE txn,
// park the genuine row on an already-deleted probe ID and let the real delete
// consume a correctly bound twin. Restore the original row verbatim, but not
// the source or its grant. No client ever observes the temporary twin.
export const keepDeletedSnapshot = internalMutation({
  args: { id: product, parkingId: product },
  handler: async (ctx, { id, parkingId }) => {
    await ownProduct(ctx, id);
    const empty = await records(ctx, parkingId);
    if (
      empty.summary ||
      empty.grant ||
      (await ctx.db.get("products", parkingId))
    )
      throw Error("Parking slot must have no source, summary or grant");
    const { summary, grant } = await publishedPair(ctx, id);
    await ctx.db.patch(summaries, summary._id, { productId: parkingId });
    const twin = await ctx.db.insert(summaries, body(summary));
    await ctx.db.patch(grants, grant._id, { summaryId: twin });
    await ctx.runMutation(internal.compactFixture.deleteProduct, { id });
    if (
      (await ctx.db.get("products", id)) ||
      (await ctx.db.get(summaries, twin)) ||
      (await ctx.db.get(grants, grant._id))
    )
      throw Error("Real delete did not remove source, bound row and grant");
    await ctx.db.replace(summaries, summary._id, body(summary));
    return summary._id;
  },
});

export const removeOrphan = internalMutation({
  args: { id: product, summaryId: v.id(summaries) },
  handler: async (ctx, { id, summaryId }) => {
    const { summary, grant } = await records(ctx, id);
    if (
      summary?._id !== summaryId ||
      summary.productId !== id ||
      !owned(summary) ||
      grant ||
      (await ctx.db.get("products", id))
    )
      throw Error("Not an ungranted write-probe orphan");
    await ctx.db.delete(summaries, summaryId);
  },
});
