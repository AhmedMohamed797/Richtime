import { expect, it } from "vitest";
import {
  priceText,
  toPiastres,
  initialFields,
  productArgs,
  type AdminCategories,
} from "../../src/lib/product-form";

it("round-trips exact EGP including Arabic decimals and safe integer boundaries", () => {
  for (const n of [0, 1, 9, 10, 29, 101, 1234567, Number.MAX_SAFE_INTEGER])
    expect(toPiastres(priceText(n))).toBe(n);
  expect(toPiastres(" ١٢٫٣٤ ")).toBe(1234);
  expect(toPiastres("۵.۷")).toBe(570);
  for (const value of [
    "",
    "1.234",
    "0x10",
    "1e2",
    "-1",
    "1,000",
    "90071992547409.92",
    "Infinity",
  ])
    expect(toPiastres(value)).toBeUndefined();
});

it("rejects invalid stock, categories, discounts, slugs and marketplace URLs", () => {
  const categories = [
    {
      id: "fixture",
      slug: "fixture",
      isActive: true,
      name: "قسم",
      sortOrder: 1,
    },
  ] as AdminCategories;
  const fields = {
    ...initialFields(),
    categoryId: "fixture",
    name: "تجريبي",
    price: "0.29",
  };
  expect(productArgs(fields, categories, false).data.price).toBe(29);
  for (const patch of [
    { stock: "-1" },
    { stock: "1.1" },
    { oldPrice: "0.29" },
    { categoryId: "missing" },
    { name: "x" },
    { slug: "!!!" },
    { colors: "x".repeat(41) },
    { jumiaUrl: "https://jumia.com.eg.invalid" },
  ])
    expect(() =>
      productArgs({ ...fields, ...patch }, categories, false),
    ).toThrow();
  expect(() => productArgs(fields, categories, true)).toThrow();
});
