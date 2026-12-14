import { convexTest } from "convex-test";
import { afterEach, describe, expect, it } from "vitest";

import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import {
  initialCategories,
  missingApprovedCategorySeeds,
} from "../../shared/categories";

const modules = import.meta.glob("../../convex/**/*.ts");

describe("protected category management", () => {
  afterEach(() => {
    delete process.env.RICHTIME_ADMIN_GOOGLE_SUB;
  });

  it("rejects anonymous administrative category access", async () => {
    process.env.RICHTIME_ADMIN_GOOGLE_SUB = "synthetic-admin";
    const t = convexTest(schema, modules);
    await expect(t.query(api.categories.listAdmin, {})).rejects.toThrow();
    await expect(
      t.mutation(api.categories.initializeApproved, {}),
    ).rejects.toThrow();
  });

  it("fails closed with missing administrator configuration", async () => {
    delete process.env.RICHTIME_ADMIN_GOOGLE_SUB;
    const t = convexTest(schema, modules);
    await expect(t.query(api.categories.listAdmin, {})).rejects.toThrow();
  });

  it("defines exactly six approved real category seeds and no offers row", () => {
    expect(initialCategories.map((category) => category.slug)).toEqual([
      "perfumes",
      "toys",
      "stationery",
      "gifts",
      "mens-bags",
      "womens-bags",
    ]);
    expect(initialCategories).toHaveLength(6);
  });

  it("initializes the approved categories idempotently for one synthetic administrator", async () => {
    const first = missingApprovedCategorySeeds([]);
    const second = missingApprovedCategorySeeds(
      first.map((category) => category.slug),
    );
    expect(first).toHaveLength(6);
    expect(second).toHaveLength(0);
  });
});
