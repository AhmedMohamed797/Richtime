function rotateLeft(value: number, count: number) {
  return (value << count) | (value >>> (32 - count));
}

export function sha1Hex(input: string) {
  const bytes = new TextEncoder().encode(input);
  const length = bytes.length * 8;
  const withLength = new Uint8Array(((bytes.length + 9 + 63) & ~63) + 0);
  withLength.set(bytes);
  withLength[bytes.length] = 0x80;
  const view = new DataView(withLength.buffer);
  view.setUint32(
    withLength.length - 8,
    Math.floor(length / 0x100000000),
    false,
  );
  view.setUint32(withLength.length - 4, length >>> 0, false);
  const words = new Uint32Array(withLength.length / 4);
  for (let i = 0; i < words.length; i++)
    words[i] = view.getUint32(i * 4, false);

  let h0 = 0x67452301,
    h1 = 0xefcdab89,
    h2 = 0x98badcfe,
    h3 = 0x10325476,
    h4 = 0xc3d2e1f0;
  for (let offset = 0; offset < words.length; offset += 16) {
    const w = new Uint32Array(80);
    for (let i = 0; i < 16; i++) w[i] = words[offset + i];
    for (let i = 16; i < 80; i++)
      w[i] = rotateLeft(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h0,
      b = h1,
      c = h2,
      d = h3,
      e = h4;
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotateLeft(a, 5) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = rotateLeft(b, 30);
      b = a;
      a = temp;
    }
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }
  return [h0, h1, h2, h3, h4]
    .map((part) => (part >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

export function signCloudinaryUpload(
  apiSecret: string,
  timestamp: number,
  folder: string,
  publicId: string,
) {
  const prefix = `${folder}/`;
  if (!publicId.startsWith(prefix)) throw new Error("MEDIA_PUBLIC_ID_MISMATCH");
  const uploadPublicId = publicId.slice(prefix.length);
  const params: Record<string, string | number | boolean> = {
    allowed_formats: "jpg,png,webp,jpeg",
    folder,
    overwrite: false,
    public_id: uploadPublicId,
    timestamp,
  };
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return sha1Hex(`${sorted}${apiSecret}`);
}
