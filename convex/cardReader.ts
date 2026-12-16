import type { PaginationResult } from "convex/server";
import type { Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { visibleCategory } from "./catalog";
import { coreDTO, productReader, type productSummary } from "./publicRead";
import { granted, liveGrant } from "./summaryProjection";

type Candidate = Doc<"productSummaries"> | Doc<"products">;
type Card = Infer<typeof productSummary>;

export function cardReader(
  ctx: QueryCtx,
  mode: "compact" | "source",
  known?: Doc<"categories">,
) {
  const reader = productReader(ctx, known);
  const table = mode === "compact" ? "productSummaries" : "products";

  async function compact(
    s: Doc<"productSummaries">,
    knownGrant?: Doc<"publicationGrants">,
  ) {
    if (
      !s.isPublished ||
      !s.thumbnailUrl ||
      !s.grantId ||
      !visibleCategory(await reader.category(s.categoryId))
    )
      return null;
    // A hidden category already denies the card. Its live read tracks reopening.
    const grant = knownGrant ?? (await liveGrant(ctx.db, s.productId));
    if (!(await granted(s, grant))) return null;
    const card: Card = {
      id: s.productId,
      name: s.name,
      slug: s.slug,
      price: s.price,
      oldPrice: s.oldPrice,
      isOffer: s.isOffer,
      available: s.available,
      thumbnailUrl: s.thumbnailUrl,
      imageAlt: s.imageAlt,
    };
    return { categoryId: s.categoryId, card };
  }

  async function fromRow(row: Candidate) {
    if ("productId" in row) return compact(row);
    // Only the explicit source rollback queries the original listing indexes.
    if (!(await reader.visible(row))) return null;
    const image = row.images.find((i) => i.isPrimary)!;
    return {
      categoryId: row.categoryId,
      card: {
        ...coreDTO(row),
        thumbnailUrl: image.thumbnailUrl ?? image.secureUrl,
        imageAlt: image.alt,
      },
    };
  }

  async function byId(id: Id<"products">) {
    if (mode === "source") {
      const p = await ctx.db.get("products", id);
      return p && fromRow(p);
    }
    const g = await liveGrant(ctx.db, id);
    if (!g) return null;
    const s = await ctx.db.get("productSummaries", g.summaryId);
    return s && compact(s, g);
  }

  async function summaries(rows: Candidate[]) {
    const cards: Card[] = [];
    for (const r of rows) {
      const result = await fromRow(r);
      if (result) cards.push(result.card);
    }
    return cards;
  }
  return {
    query: () => ctx.db.query(table),
    byId,
    async related(rows: AsyncIterable<Candidate>, id: Id<"products">) {
      const cards: Card[] = [];
      let scanned = 0;
      for await (const row of rows) {
        if (("productId" in row ? row.productId : row._id) !== id) {
          const result = await fromRow(row);
          if (result) cards.push(result.card);
        }
        // Count even excluded or invalid rows against the original scan bound.
        if (++scanned === 8 || cards.length === 4) break;
      }
      return cards;
    },
    async favorites(ids: Set<Id<"products">>) {
      const cards: Card[] = [];
      for (const id of ids) {
        const result = await byId(id);
        if (result) cards.push(result.card);
      }
      return cards;
    },
    async page(result: PaginationResult<Candidate>) {
      return { ...result, page: await summaries(result.page) };
    },
  };
}
