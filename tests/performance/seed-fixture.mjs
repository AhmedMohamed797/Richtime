// Copied only into an isolated backend, never into the development deployment.
import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { categoryFields, productFields } from "./fields";

export const initialize = internalMutation({
  args: {
    compact: v.optional(v.boolean()),
    specs: v.array(
      v.object({ ...categoryFields, slug: v.string(), updatedAt: v.number() }),
    ),
  },
  handler: async (ctx, { specs, compact }) => {
    if (specs.length !== 6) throw Error("Expected initial categories");
    for (const table of [
      "categories",
      "products",
      "siteSettings",
      ...(compact
        ? ["productSummaries", "publicationGrants", "catalogReadState"]
        : []),
    ]) {
      if (await ctx.db.query(table).first())
        throw Error("Fixture requires an empty database");
    }
    const categories = [];
    for (const spec of specs) {
      const id = await ctx.db.insert("categories", spec);
      categories.push(await ctx.db.get("categories", id));
    }
    const id = await ctx.db.insert("siteSettings", {
      key: "site",
      updatedAt: 1,
      bannerTitle: "Fictional benchmark banner",
      bannerImage: {
        publicId: "fixture/banner",
        secureUrl: "https://images.invalid/banner.webp",
        width: 640,
        height: 240,
        alt: "Fixture",
        sortOrder: 0,
        isPrimary: true,
      },
    });
    return { categories, settings: await ctx.db.get("siteSettings", id) };
  },
});

export const insertBatch = internalMutation({
  args: {
    batch: v.array(
      v.object({
        ...productFields,
        slug: v.string(),
        normalizedName: v.string(),
        createdAt: v.number(),
        updatedAt: v.number(),
        isPublished: v.boolean(),
      }),
    ),
  },
  handler: async (ctx, { batch }) => {
    if (!batch.length || batch.length > 32)
      throw Error("Invalid seed batch size");
    const ids = [];
    // Deliberately raw in BOTH arms: integrated summaries must come exclusively
    // from the application's bounded migration after all legacy inserts finish.
    for (const doc of batch) ids.push(await ctx.db.insert("products", doc));
    return ids;
  },
});

export const documents = internalQuery({
  args: { ids: v.array(v.id("products")) },
  handler: async (ctx, { ids }) => {
    if (ids.length > 32) throw Error("Invalid document sample size");
    return Promise.all(ids.map((id) => ctx.db.get("products", id)));
  },
});
