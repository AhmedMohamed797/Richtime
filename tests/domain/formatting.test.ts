import { expect, it } from "vitest";
import { formatEgp } from "../../src/lib/currency";
import { formatNumber, formatPercent } from "../../src/lib/numbers";

it("formats numeric displays with explicit Latin numbering and preserves EGP", () => {
  expect(formatNumber(0)).toBe("0");
  expect(formatNumber(1234)).toBe("1,234");
  expect(formatNumber(1234567)).toBe("1,234,567");
  expect(formatPercent(20)).toBe("20%");
  expect(formatEgp(12_345)).toContain("123.45");
  expect(formatEgp(12_345)).toContain("ج.م.");
  expect(formatEgp(Number.MAX_SAFE_INTEGER)).toContain("90,071,992,547,409.91");
  for (const output of [
    formatNumber(1234),
    formatPercent(20),
    formatEgp(12_345),
  ])
    expect(output).not.toMatch(/[٠-٩۰-۹]/);
});
