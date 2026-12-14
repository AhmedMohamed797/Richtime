import { ImageOff } from "lucide-react";
import { useState, type CSSProperties } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { isValidatedCloudinaryDeliveryUrl } from "@/lib/cloudinary-delivery";

export type ProductImageProps = {
  src: string | null | undefined;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  fit?: "contain" | "cover";
  className?: string;
  sizes?: string;
  priority?: boolean;
  fallbackLabel?: string;
  cloudName?: string;
};

function hasValidIntrinsicSize(
  width: number | undefined,
  height: number | undefined,
): boolean {
  return (
    typeof width === "number" &&
    typeof height === "number" &&
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0 &&
    width <= 4096 &&
    height <= 4096
  );
}

function ProductImageBody({
  src,
  alt,
  width,
  height,
  fit,
  sizes,
  priority,
  fallbackLabel,
  className,
  style,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fit: "contain" | "cover";
  sizes: string;
  priority: boolean;
  fallbackLabel: string;
  className: string;
  style: CSSProperties;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading",
  );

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
          width={width}
          height={height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          sizes={sizes}
          className={`absolute inset-0 size-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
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

export function ProductImage({
  src,
  alt,
  width,
  height,
  aspectRatio,
  fit = "contain",
  className = "",
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px",
  priority = false,
  fallbackLabel = "الصورة غير متاحة",
  cloudName,
}: ProductImageProps) {
  const intrinsic = hasValidIntrinsicSize(width, height);
  const ratio =
    aspectRatio?.trim() || (intrinsic ? `${width}/${height}` : "1 / 1");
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
    <ProductImageBody
      key={src}
      src={src}
      alt={alt}
      width={intrinsic ? width : undefined}
      height={intrinsic ? height : undefined}
      fit={fit}
      sizes={sizes}
      priority={priority}
      fallbackLabel={fallbackLabel}
      className={className}
      style={style}
    />
  );
}
