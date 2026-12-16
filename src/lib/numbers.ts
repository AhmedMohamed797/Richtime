const latinNumber = new Intl.NumberFormat("ar-EG-u-nu-latn", {
  numberingSystem: "latn",
});

export function formatNumber(value: number) {
  return latinNumber.format(value);
}

export function formatPercent(value: number) {
  return `${formatNumber(value)}%`;
}
