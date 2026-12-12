import { ImageOff } from "lucide-react";
import { useState, type CSSProperties } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { isValidatedCloudinaryDeliveryUrl } from "@/lib/cloudinary-delivery";

export type ProductImageProps = {
  src: string | null | undefined;
  alt: string;
  width: number;
  height: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fallbackLabel?: string;
  cloudName?: string;
};

export function ProductImage({
  src,
  alt,
  width,
  height,
  className = "",
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px",
  priority = false,
  fallbackLabel = "الصورة غير متاحة",
  cloudName,
}: ProductImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading",
  );
  const safeWidth =
    Number.isInteger(width) && width > 0 && width <= 4096 ? width : 1600;
  const safeHeight =
    Number.isInteger(height) && height > 0 && height <= 4096 ? height : 1600;
  const ratio = `${safeWidth}/${safeHeight}`;
  const style: CSSProperties = { aspectRatio: ratio };
  const valid =
    typeof src === "string" && isValidatedCloudinaryDeliveryUrl(src, cloudName);

  if (!valid) {
    return (
      <div
        role="img"
        aria-label={fallbackLabel}
        className={`grid place-items-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground ${className}`}
        style={style}
      >
        <ImageOff className="size-8" aria-hidden="true" />
        <span className="sr-only">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-border bg-muted ${className}`}
      style={style}
      data-image-status={status}
    >
      {status === "loading" && (
        <Skeleton
          aria-hidden="true"
          className="absolute inset-0 h-full w-full rounded-none motion-reduce:animate-none"
        />
      )}
      {status !== "error" ? (
        <img
          src={src}
          alt={alt}
          width={safeWidth}
          height={safeHeight}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          sizes={sizes}
          className="absolute inset-0 size-full object-contain"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
        />
      ) : (
        <div
          role="img"
          aria-label={fallbackLabel}
          className="absolute inset-0 grid place-items-center text-muted-foreground"
        >
          <ImageOff className="size-8" aria-hidden="true" />
          <span className="sr-only">{fallbackLabel}</span>
        </div>
      )}
    </div>
  );
}
