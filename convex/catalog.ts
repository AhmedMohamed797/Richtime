import { v } from "convex/values";
import {
  internalMutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { categoryFields, productFields, settingsFields } from "./fields";
import {
  fail,
  integer,
  normalizeProduct,
  optionalText,
  phone,
  ready,
  slugBase,
  socialUrl,
  trimmed,
  validateImage,
  validForPublication,
} from "./validation";

async function chooseSlug(
  name: string,
  explicit: string | undefined,
  current: { slug: string; _id: string } | null,
  lookup: (s: string) => Promise<{ _id: string } | null>,
  category = false,
) {
  if (explicit === undefined && current) return current.slug;
  const base = slugBase(explicit ?? name);
  if (explicit !== undefined && Array.from(explicit.trim()).length > 120)
    fail("TEXT_LENGTH", "slug");
  if (category && base === "offers") fail("RESERVED_SLUG", "slug");
  for (let n = 1; n <= 32; n++) {
    const suffix = n === 1 ? "" : "-" + n;
    const slug =
      Array.from(base)
        .slice(0, 120 - suffix.length)
        .join("")
        .replace(/-$/, "") + suffix;
    const match = await lookup(slug);
    if (!match || match._id === current?._id) return slug;
    if (explicit !== undefined || category) fail("SLUG_TAKEN", "slug");
  }
  return fail("SLUG_TAKEN", "slug");
}

// All future public projections must call this before returning product data.
export function visibleCategory(
  c: Doc<"categories"> | null,
): c is Doc<"categories"> {
  return !!c?.isActive && c.syncCursor === undefined && c.slug !== "offers";
}
export async function publiclyVisible(
  ctx: QueryCtx,
  p: Doc<"products">,
  lookup = (id: Id<"categories">) => ctx.db.get("categories", id),
) {
  if (!p.isPublished || !validForPublication(p)) return false;
  return visibleCategory(await lookup(p.categoryId));
}
export const saveProduct = internalMutation({
  args: {
    id: v.optional(v.id("products")),
    slug: v.optional(v.string()),
    data: v.object(productFields),
  },
  handler: async (ctx, { id, slug: requested, data }) => {
    const previous = id ? await ctx.db.get("products", id) : null;
    if (id && !previous) fail("NOT_FOUND", "product");
    const p = normalizeProduct(data);
    const cat = await ctx.db.get("categories", p.categoryId);
    if (!cat) fail("NOT_FOUND", "category");
    if (p.isActive && !ready(p)) fail("INCOMPLETE_PRODUCT", "isActive");
    const slug = await chooseSlug(p.name, requested, previous, (s) =>
      ctx.db
        .query("products")
        .withIndex("by_slug", (q) => q.eq("slug", s))
        .unique(),
    );
    const now = Date.now(),
      doc = {
        ...p,
        slug,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        isPublished: cat.isActive && ready(p),
      };
    if (id) {
      await ctx.db.replace("products", id, doc);
      return id;
    }
    return ctx.db.insert("products", doc);
  },
});
export const saveCategory = internalMutation({
  args: {
    id: v.optional(v.id("categories")),
    slug: v.optional(v.string()),
    data: v.object(categoryFields),
  },
  handler: async (ctx, { id, slug: requested, data }) => {
    const previous = id ? await ctx.db.get("categories", id) : null;
    if (id && !previous) fail("NOT_FOUND", "category");
    const name = trimmed(data.name, "name", 2, 150);
    const slug = await chooseSlug(
      name,
      requested,
      previous,
      (s) =>
        ctx.db
          .query("categories")
          .withIndex("by_slug", (q) => q.eq("slug", s))
          .unique(),
      true,
    );
    const doc = {
      ...data,
      name,
      slug,
      image: data.image && validateImage(data.image),
      description: optionalText(data.description, "description", 5000),
      sortOrder: integer(data.sortOrder, "sortOrder"),
      updatedAt: Date.now(),
    };
    if (!id) return ctx.db.insert("categories", doc);
    const changed = previous?.isActive !== data.isActive;
    await ctx.db.replace("categories", id, {
      ...doc,
      syncCursor: changed ? null : previous?.syncCursor,
    });
    if (changed) await scheduleSync(ctx, id);
    return id;
  },
});
async function scheduleSync(ctx: MutationCtx, id: Id<"categories">) {
  await ctx.scheduler.runAfter(0, internal.catalog.syncCategory, { id });
}
export const syncCategory = internalMutation({
  args: { id: v.id("categories") },
  handler: async (ctx, { id }): Promise<void> => {
    const c = await ctx.db.get("categories", id);
    if (!c || c.syncCursor === undefined) return;
    const batch = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", id))
      .paginate({
        cursor: c.syncCursor,
        numItems: 16,
        maximumBytesRead: 512 * 1024,
      });
    for (const p of batch.page) {
      const published = c.isActive && validForPublication(p);
      if (p.isPublished !== published)
        await ctx.db.patch("products", p._id, { isPublished: published });
    }
    await ctx.db.patch("categories", id, {
      syncCursor: batch.isDone ? undefined : batch.continueCursor,
    });
    if (!batch.isDone) await scheduleSync(ctx, id);
  },
});
export const deleteCategory = internalMutation({
  args: { id: v.id("categories") },
  handler: async (ctx, { id }) => {
    if (!(await ctx.db.get("categories", id))) fail("NOT_FOUND", "category");
    if (
      await ctx.db
        .query("products")
        .withIndex("by_category", (q) => q.eq("categoryId", id))
        .first()
    )
      fail("CATEGORY_REFERENCED", "category");
    await ctx.db.delete("categories", id);
  },
});
export const saveSettings = internalMutation({
  args: { data: v.object(settingsFields) },
  handler: async (ctx, { data }) => {
    const matches = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "site"))
      .take(2);
    if (matches.length > 1) fail("DUPLICATE_SETTINGS", "key");
    const email = optionalText(data.email, "email", 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail("INVALID_EMAIL", "email");
    if ((data.socialLinks?.length ?? 0) > 20) fail("LINK_LIMIT", "socialLinks");
    const doc = {
      key: "site" as const,
      updatedAt: Date.now(),
      bannerTitle: optionalText(data.bannerTitle, "bannerTitle", 150),
      bannerImage: data.bannerImage && validateImage(data.bannerImage),
      email,
      phone: phone(data.phone, "phone"),
      whatsappNumber: phone(data.whatsappNumber, "whatsappNumber"),
      socialLinks: data.socialLinks?.map((l) => ({
        label: trimmed(l.label, "label", 1, 80),
        url: socialUrl(l.url),
      })),
    };
    if (matches[0]) {
      await ctx.db.replace("siteSettings", matches[0]._id, doc);
      return matches[0]._id;
    }
    return ctx.db.insert("siteSettings", doc);
  },
});
