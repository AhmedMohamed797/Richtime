export const CLOUDINARY_DELIVERY_HOST = "res.cloudinary.com";

export function isValidatedCloudinaryDeliveryUrl(
  value: string,
  cloudName?: string,
) {
  if (!value) return false;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== CLOUDINARY_DELIVERY_HOST ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return false;
    if (url.pathname.includes("//") || url.pathname.includes("\\"))
      return false;
    const parts = url.pathname.split("/").filter(Boolean);
    if (
      parts.length < 5 ||
      parts[1] !== "image" ||
      parts[2] !== "upload" ||
      !/^v\d+$/.test(parts[3])
    )
      return false;
    if (cloudName && parts[0] !== cloudName) return false;
    const publicIdParts = parts.slice(4);
    if (
      publicIdParts.some(
        (part) =>
          !part || part === "." || part === ".." || /%(?:2f|5c|2e)/i.test(part),
      )
    )
      return false;
    let decodedPublicIdParts: string[];
    try {
      decodedPublicIdParts = publicIdParts.map((part) =>
        decodeURIComponent(part),
      );
    } catch {
      return false;
    }
    const finalName = decodedPublicIdParts.at(-1) ?? "";
    if (!/\.(?:jpe?g|png|webp)$/i.test(finalName)) return false;
    const transformationPattern =
      /^(?:(?:w|h|dpr|q|ar|x|y|z|e|g|f|c|fl|b|t|l|u|so|eo|du)_|(?:[a-z]{1,3}\d+(?:,[a-z]{1,3}\d+)*)$)/i;
    return !decodedPublicIdParts.some((part) =>
      transformationPattern.test(part),
    );
  } catch {
    return false;
  }
}
