const egyptianPound = new Intl.NumberFormat("ar-EG-u-nu-latn", {
  style: "currency",
  currency: "EGP",
  numberingSystem: "latn",
});

export function formatEgp(priceMinor: number) {
  const minorUnits = BigInt(priceMinor);
  const unsignedMinor = minorUnits < 0n ? -minorUnits : minorUnits;
  const pounds = unsignedMinor / 100n;
  const piastres = (unsignedMinor % 100n).toString().padStart(2, "0");
  const sign = minorUnits < 0n ? "-" : "";
  return egyptianPound.format(`${sign}${pounds}.${piastres}` as `${number}`);
}
