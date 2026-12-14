import type { WithoutSystemFields } from "convex/server";
import { v, type ObjectType, type PropertyValidators } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  type DatabaseReader,
  type DatabaseWriter,
  type MutationCtx,
} from "./_generated/server";
import { assertCatalogWritable } from "./readState";
import { synchronize } from "./summaryProjection";
import { requireAdmin } from "./authz";
import { productMedia } from "./media";

function catalogWrites(db: DatabaseWriter) {
  return {
    async saveProduct(
      doc: WithoutSystemFields<Doc<"products">>,
      id?: Id<"products">,
    ) {
      const productId = id ?? (await db.insert("products", doc));
      if (id) await db.replace("products", id, doc);
      // Only a new product (or the canonical-order backfill) can create a card.
      // Recreating a missing historical card here would change search tie order.
      await synchronize(db, productId, id === undefined);
      return productId;
    },
    async unpublishProduct(p: Doc<"products">) {
      await db.patch("products", p._id, {
        isActive: false,
        isPublished: false,
        updatedAt: Math.max(Date.now(), p.updatedAt + 1),
      });
      await synchronize(db, p._id, false);
    },
    async setPublished(p: Doc<"products">, isPublished: boolean) {
      if (p.isPublished !== isPublished)
        await db.patch("products", p._id, { isPublished });
      await synchronize(db, p._id, false);
    },
    async deleteProduct(id: Id<"products">) {
      await db.delete("products", id);
      await synchronize(db, id);
    },
    async saveCategory(
      doc: WithoutSystemFields<Doc<"categories">>,
      id?: Id<"categories">,
    ) {
      if (!id) return db.insert("categories", doc);
      await db.replace("categories", id, doc);
      return id;
    },
    checkpoint(id: Id<"categories">, syncCursor: string | undefined) {
      return db.patch("categories", id, { syncCursor });
    },
    deleteCategory: (id: Id<"categories">) => db.delete("categories", id),
    async saveSettings(
      doc: WithoutSystemFields<Doc<"siteSettings">>,
      id?: Id<"siteSettings">,
    ) {
      if (!id) return db.insert("siteSettings", doc);
      await db.replace("siteSettings", id, doc);
      return id;
    },
    // Called only after settings successfully stopped publishing a banner.
    async detachSettingsBanner(publicId: string, ownerUserId: Id<"users">) {
      const asset = await db
        .query("mediaAssets")
        .withIndex("by_public_id", (q) => q.eq("publicId", publicId))
        .unique();
      if (
        !asset ||
        asset.assetType !== "banner" ||
        asset.ownerUserId !== ownerUserId
      )
        return null;
      if (
        asset.referenceCount > 0 &&
        asset.referenceType === "settings" &&
        asset.referenceId === "site"
      ) {
        const remaining = asset.referenceCount - 1;
        await db.patch("mediaAssets", asset._id, {
          status: remaining === 0 ? "verified" : "attached",
          referenceCount: remaining,
          referenceType: remaining === 0 ? undefined : "settings",
          referenceId: remaining === 0 ? undefined : "site",
          updatedAt: Date.now(),
        });
      }
      return asset._id;
    },
  };
}

export type CatalogCtx = {
  db: Pick<DatabaseReader, "get" | "query">;
  scheduler: MutationCtx["scheduler"];
  write: ReturnType<typeof catalogWrites>;
};

// Domain handlers get typed source operations, not a raw database writer.
export function catalogMutation<A extends PropertyValidators, R>(def: {
  args: A;
  handler: (ctx: CatalogCtx, args: ObjectType<A>) => R;
}) {
  return internalMutation({
    args: v.object(def.args),
    handler: async (ctx, args) => {
      await assertCatalogWritable(ctx.db);
      return def.handler(
        {
          db: {
            get: ctx.db.get.bind(ctx.db),
            query: ctx.db.query.bind(ctx.db),
          },
          scheduler: ctx.scheduler,
          write: catalogWrites(ctx.db),
        },
        args,
      );
    },
  });
}

export function protectedCatalogMutation<A extends PropertyValidators, R>(def: {
  args: A;
  handler: (
    ctx: CatalogCtx,
    args: ObjectType<A>,
    media: ReturnType<typeof productMedia>,
    adminId: Id<"users">,
  ) => R;
}) {
  return mutation({
    args: v.object(def.args),
    handler: async (ctx, args) => {
      const admin = await requireAdmin(ctx);
      await assertCatalogWritable(ctx.db);
      return def.handler(
        {
          db: {
            get: ctx.db.get.bind(ctx.db),
            query: ctx.db.query.bind(ctx.db),
          },
          scheduler: ctx.scheduler,
          write: catalogWrites(ctx.db),
        },
        args,
        productMedia(ctx, admin.userId),
        admin.userId,
      );
    },
  });
}
