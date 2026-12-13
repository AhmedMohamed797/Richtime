import { v, type Infer } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { categoryIconIds } from "../shared/categories";
import { catalogMutation, type CatalogCtx } from "./catalogDomain";
import { categoryFields, image, productFields, settingsFields } from "./fields";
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
export async function saveProductDomain(
  ctx: CatalogCtx,
  previous: Doc<"products"> | null,
  data: Parameters<typeof normalizeProduct>[0],
  requested?: string,
) {
  const p = normalizeProduct(data);
  const cat = await ctx.db.get("categories", p.categoryId);
  if (!cat || cat.slug === "offers") fail("NOT_FOUND", "category");
  if (p.isActive && !ready(p)) fail("INCOMPLETE_PRODUCT", "isActive");
  const slug = await chooseSlug(p.name, requested, previous, (s) =>
    ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", s))
      .unique(),
  );
  const now = Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1),
    doc = {
      ...p,
      slug,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      isPublished: cat.isActive && ready(p),
    };
  return ctx.write.saveProduct(doc, previous?._id);
}
export const saveProduct = catalogMutation({
  args: {
    id: v.optional(v.id("products")),
    slug: v.optional(v.string()),
    data: v.object(productFields),
  },
  handler: async (ctx, { id, slug: requested, data }) => {
    const previous = id ? await ctx.db.get("products", id) : null;
    if (id && !previous) fail("NOT_FOUND", "product");
    return saveProductDomain(ctx, previous, data, requested);
  },
});
export const deleteProduct = catalogMutation({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    if (!(await ctx.db.get("products", id))) fail("NOT_FOUND", "product");
    await ctx.write.deleteProduct(id);
  },
});
export async function saveCategoryDomain(
  ctx: CatalogCtx,
  {
    id,
    slug: requested,
    data,
  }: {
    id?: Id<"categories">;
    slug?: string;
    data: {
      name: string;
      description?: string;
      image?: Infer<typeof image>;
      icon?: (typeof categoryIconIds)[number];
      isActive: boolean;
      sortOrder: number;
    };
  },
) {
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
  if (!id) return ctx.write.saveCategory(doc);
  const changed = previous?.isActive !== data.isActive;
  await ctx.write.saveCategory(
    {
      ...doc,
      syncCursor: changed ? null : previous?.syncCursor,
    },
    id,
  );
  if (changed) await scheduleSync(ctx, id);
  return id;
}
export const saveCategory = catalogMutation({
  args: {
    id: v.optional(v.id("categories")),
    slug: v.optional(v.string()),
    data: v.object(categoryFields),
  },
  handler: saveCategoryDomain,
});
async function scheduleSync(
  ctx: Pick<MutationCtx, "scheduler">,
  id: Id<"categories">,
) {
  await ctx.scheduler.runAfter(0, internal.catalog.syncCategory, { id });
}
export const syncCategory = catalogMutation({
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
      await ctx.write.setPublished(p, published);
    }
    await ctx.write.checkpoint(
      id,
      batch.isDone ? undefined : batch.continueCursor,
    );
    if (!batch.isDone) await scheduleSync(ctx, id);
  },
});
export async function deleteCategoryDomain(
  ctx: CatalogCtx,
  { id }: { id: Id<"categories"> },
) {
  if (!(await ctx.db.get("categories", id))) fail("NOT_FOUND", "category");
  if (
    await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", id))
      .first()
  )
    fail("CATEGORY_REFERENCED", "category");
  await ctx.write.deleteCategory(id);
}
export const deleteCategory = catalogMutation({
  args: { id: v.id("categories") },
  handler: deleteCategoryDomain,
});
export const saveSettings = catalogMutation({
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
    return ctx.write.saveSettings(doc, matches[0]?._id);
  },
});
