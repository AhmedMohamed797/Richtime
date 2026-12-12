export const IMAGE_MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const IMAGE_MAX_OUTPUT_BYTES = 500 * 1024;
export const IMAGE_MAX_DIMENSION = 4096;
export const IMAGE_TARGET_DIMENSION = 1600;

export type PreparedImage = {
  file: File;
  width: number;
  height: number;
  bytes: number;
  format: "image/webp" | "image/png" | "image/jpeg";
};

function hasTransparentPixels(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  if (width * height > 4_000_000) return true;
  const data = context.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 64) if (data[i] < 255) return true;
  return false;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("نوع الصورة غير مدعوم");
  if (file.size <= 0 || file.size > IMAGE_MAX_SOURCE_BYTES)
    throw new Error("حجم الصورة غير صالح");
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  try {
    if (
      !bitmap.width ||
      !bitmap.height ||
      bitmap.width > IMAGE_MAX_DIMENSION ||
      bitmap.height > IMAGE_MAX_DIMENSION
    )
      throw new Error("أبعاد الصورة غير صالحة");
    const scale = Math.min(
      1,
      IMAGE_TARGET_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر معالجة الصورة");
    context.drawImage(bitmap, 0, 0, width, height);
    const transparent = hasTransparentPixels(context, width, height);
    const format: PreparedImage["format"] = transparent
      ? "image/png"
      : file.type === "image/jpeg"
        ? "image/jpeg"
        : "image/webp";
    const quality = format === "image/png" ? undefined : 0.86;
    let blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result ? resolve(result) : reject(new Error("تعذر ضغط الصورة")),
        format,
        quality,
      );
    });
    if (blob.size > IMAGE_MAX_OUTPUT_BYTES) {
      const smaller = document.createElement("canvas");
      const ratio = Math.sqrt(IMAGE_MAX_OUTPUT_BYTES / blob.size);
      smaller.width = Math.max(1, Math.round(width * ratio));
      smaller.height = Math.max(1, Math.round(height * ratio));
      const smallerContext = smaller.getContext("2d");
      if (!smallerContext) throw new Error("تعذر ضغط الصورة");
      smallerContext.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      blob = await new Promise<Blob>((resolve, reject) => {
        smaller.toBlob(
          (result) =>
            result ? resolve(result) : reject(new Error("تعذر ضغط الصورة")),
          format,
          quality,
        );
      });
    }
    if (blob.size <= 0 || blob.size > IMAGE_MAX_OUTPUT_BYTES)
      throw new Error("تعذر الوصول إلى حجم صورة مناسب");
    const name = `richtime-${crypto.randomUUID()}.${format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp"}`;
    return {
      file: new File([blob], name, { type: format }),
      width,
      height,
      bytes: blob.size,
      format,
    };
  } finally {
    bitmap.close();
  }
}

export type UploadAuthorization = {
  ticketId: string;
  publicId: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  endpoint: string;
  allowedFormats: string[];
  authorizationExpiresAt: number;
  signatureExpiresAt: number;
};

export type UploadResult = {
  public_id: string;
  asset_id?: string;
  version: number;
  resource_type: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  secure_url: string;
  signature?: string;
};

export function cloudinaryUploadPublicId(folder: string, publicId: string) {
  const prefix = `${folder}/`;
  if (!publicId.startsWith(prefix))
    throw new Error("معرّف الصورة لا ينتمي إلى namespace المصرح");
  return publicId.slice(prefix.length);
}

export function directUpload(
  authorization: UploadAuthorization,
  prepared: PreparedImage,
  options: {
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });
  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", authorization.endpoint, true);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        options.onProgress?.(
          Math.max(
            0,
            Math.min(100, Math.round((event.loaded / event.total) * 100)),
          ),
        );
    };
    xhr.onload = () => {
      options.signal?.removeEventListener("abort", abort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as UploadResult);
        } catch {
          reject(new Error("استجابة Cloudinary غير صالحة"));
        }
      } else {
        reject(new Error("فشل رفع الصورة"));
      }
    };
    xhr.onerror = () => reject(new Error("فشل الاتصال بـ Cloudinary"));
    xhr.onabort = () =>
      reject(new DOMException("تم إلغاء الرفع", "AbortError"));
    controller.signal.addEventListener("abort", () => xhr.abort(), {
      once: true,
    });
    const form = new FormData();
    form.append("file", prepared.file);
    form.append("api_key", authorization.apiKey);
    form.append("timestamp", String(authorization.timestamp));
    form.append("signature", authorization.signature);
    form.append(
      "public_id",
      cloudinaryUploadPublicId(authorization.folder, authorization.publicId),
    );
    form.append("folder", authorization.folder);
    form.append("overwrite", "false");
    form.append("allowed_formats", "jpg,png,webp,jpeg");
    xhr.send(form);
  });
}
