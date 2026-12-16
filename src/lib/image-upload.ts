export const IMAGE_MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const IMAGE_MAX_OUTPUT_BYTES = 500 * 1024;
export const IMAGE_MAX_DIMENSION = 4096;
export const IMAGE_TARGET_DIMENSION = 1600;
export const IMAGE_PREFERRED_OUTPUT_BYTES = 250 * 1024;
export const IMAGE_COMPRESSION_QUALITY = 0.86;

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
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 255) return true;
  }
  return false;
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("نوع الصورة غير مدعوم");
  if (file.size <= 0 || file.size > IMAGE_MAX_SOURCE_BYTES)
    throw new Error("حجم الصورة غير صالح");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (error) {
    throw new Error("تعذر قراءة الصورة أو أن الملف تالف", { cause: error });
  }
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
    const encodeCanvas = (
      target: HTMLCanvasElement,
      format: PreparedImage["format"],
    ) =>
      new Promise<Blob>((resolve, reject) => {
        target.toBlob(
          (result) =>
            result ? resolve(result) : reject(new Error("تعذر ضغط الصورة")),
          format,
          format === "image/png" ? undefined : IMAGE_COMPRESSION_QUALITY,
        );
      });

    const candidateFormats: PreparedImage["format"][] = transparent
      ? ["image/png", "image/webp"]
      : ["image/webp", "image/jpeg", "image/png"];
    const candidates: Array<{ blob: Blob; format: PreparedImage["format"] }> =
      [];
    for (const candidateFormat of candidateFormats) {
      try {
        const candidate = await encodeCanvas(canvas, candidateFormat);
        if (candidate.size > 0 && candidate.type === candidateFormat) {
          candidates.push({ blob: candidate, format: candidateFormat });
        }
      } catch {
        // Try the remaining formats. Browsers may omit WebP or canvas encoding.
      }
    }
    if (candidates.length === 0)
      throw new Error("تعذر ضغط الصورة باستخدام متصفح غير متوافق");
    candidates.sort((left, right) => left.blob.size - right.blob.size);
    const preferred = candidates.find(
      (item) => item.blob.size <= IMAGE_PREFERRED_OUTPUT_BYTES,
    );
    const compliant = candidates.find(
      (item) => item.blob.size <= IMAGE_MAX_OUTPUT_BYTES,
    );
    const selected = preferred ?? compliant ?? candidates[0];
    let blob = selected.blob;
    let displayWidth = width;
    let displayHeight = height;
    const format = selected.format;
    if (blob.size > IMAGE_MAX_OUTPUT_BYTES) {
      // Staged downscale fallback: every encoded candidate exceeded the hard
      // cap, so shrink the source and re-encode until the output fits the cap.
      let scale = 1;
      for (
        let attempt = 0;
        attempt < 8 && blob.size > IMAGE_MAX_OUTPUT_BYTES;
        attempt++
      ) {
        scale *= 0.8;
        const longSide = Math.max(bitmap.width, bitmap.height);
        const target = Math.max(200, Math.round(longSide * scale));
        const ratio = target / longSide;
        const smaller = document.createElement("canvas");
        smaller.width = Math.max(1, Math.round(bitmap.width * ratio));
        smaller.height = Math.max(1, Math.round(bitmap.height * ratio));
        const smallerContext = smaller.getContext("2d");
        if (!smallerContext) throw new Error("تعذر ضغط الصورة");
        smallerContext.drawImage(bitmap, 0, 0, smaller.width, smaller.height);
        blob = await encodeCanvas(smaller, format);
        displayWidth = smaller.width;
        displayHeight = smaller.height;
      }
      if (blob.size > IMAGE_MAX_OUTPUT_BYTES)
        throw new Error("تعذر الوصول إلى حجم صورة مناسبة");
    }
    if (blob.size <= 0) throw new Error("تعذر الوصول إلى حجم صورة مناسبة");
    const name = `richtime-${crypto.randomUUID()}.${format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp"}`;
    return {
      file: new File([blob], name, { type: format }),
      width: displayWidth,
      height: displayHeight,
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
  if (options.signal?.aborted)
    return Promise.reject(new DOMException("تم إلغاء الرفع", "AbortError"));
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
