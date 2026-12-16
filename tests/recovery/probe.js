// Copied into fresh disposable backends only. Never register in the app.
import { internalMutation, internalQuery } from "./_generated/server";
import { synchronize } from "./summaryProjection";
import { v } from "convex/values";

const tables = [
  "users",
  "categories",
  "products",
  "productSummaries",
  "publicationGrants",
  "catalogReadState",
  "siteSettings",
  "catalogStats",
  "categoryStats",
  "catalogStatsTask",
  "mediaAssets",
  "mediaDeletionRequests",
];
export const inspect = internalQuery({
  args: {},
  handler: async ({ db }) => {
    const result = {};
    for (const table of tables) {
      result[table] = await db.query(table).take(101);
      if (result[table].length > 100) throw Error("oversized fixture");
    }
    return result;
  },
});

export const seed = internalMutation({
  args: { sizes: v.array(v.number()) },
  handler: async ({ db }, { sizes }) => {
    if ((await db.query("users").first()) || sizes.length !== 26)
      throw Error("unexpected fixture");
    const ownerUserId = await db.insert("users", {
      googleId: "recovery-owner",
      emailVerified: true,
    });
    await db.insert("users", {
      googleId: "recovery-other",
      emailVerified: true,
    });
    await db.insert("catalogReadState", { stage: "closed" });
    const image = (n, sortOrder = 0) => ({
      publicId: "recovery/img-" + n,
      secureUrl: "https://fixture.invalid/recovery/img-" + n + ".png",
      width: 1,
      height: 1,
      isPrimary: sortOrder === 0,
      sortOrder,
      alt: "Synthetic " + n,
    });
    const attach = async (
      n,
      assetType,
      referenceType,
      referenceId,
      count = 1,
    ) => {
      const { publicId, secureUrl, width, height } = image(n);
      await db.insert("mediaAssets", {
        ticketId: "local-" + n,
        publicId,
        secureUrl,
        ownerUserId,
        assetType,
        referenceType,
        referenceId,
        referenceCount: count,
        cloudName: "offline",
        environment: "recovery",
        folder: "recovery",
        purpose: "upload",
        status: "attached",
        providerAssetId: "local-original-" + n,
        providerVersion: 1,
        bytes: sizes[n],
        format: "png",
        width,
        height,
        createdAt: 1,
        updatedAt: 1,
        attemptCount: 1,
        authorizationExpiresAt: 1,
        signatureIssuedAt: 0,
        signatureExpiresAt: 1,
      });
    };
    const categories = [];
    for (let i = 0; i < 3; i++)
      categories.push(
        await db.insert("categories", {
          name: "Group " + i,
          slug: "group-" + i,
          isActive: i !== 2,
          sortOrder: i,
          updatedAt: 1,
          ...(i < 2 ? { image: image(24) } : {}),
        }),
      );
    await attach(24, "category", "category", categories[0], 2);
    await db.insert("siteSettings", {
      key: "site",
      bannerTitle: "Synthetic recovery",
      bannerImage: image(25),
      updatedAt: 1,
    });
    await attach(25, "banner", "settings", "site");
    for (let i = 0; i < 12; i++) {
      const name = "Sample " + i;
      const id = await db.insert("products", {
        categoryId: categories[i % 3],
        name,
        normalizedName: name.toLowerCase(),
        slug: "sample-" + i,
        price: 1000 + i,
        stock: i % 4 === 0 ? 0 : 3,
        description: "Synthetic",
        colors: [],
        isActive: i !== 1,
        isOffer: i % 2 === 0,
        isPublished: i % 3 !== 2 && i !== 1,
        createdAt: i,
        updatedAt: 1,
        images: [image(i * 2), image(i * 2 + 1, 1)],
      });
      await synchronize(db, id);
      await attach(i * 2, "product", "product", id);
      await attach(i * 2 + 1, "product", "product", id);
    }
  },
});
export const drift = internalMutation({
  args: {},
  handler: async ({ db }) => {
    const stats = await db.query("catalogStats").unique();
    await db.patch(stats._id, { totalProducts: 999 });
  },
});
