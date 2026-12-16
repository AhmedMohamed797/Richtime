import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { ProductImage } from "@/components/media/product-image";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/numbers";

type GalleryProps = {
  name: string;
  images: readonly { url: string; alt?: string }[];
};

export function ProductGallery({ name, images: items }: GalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const images = items.length ? items : [{ url: "", alt: name }];
  const safeIndex = Math.min(selectedIndex, images.length - 1);
  const selected = images[safeIndex];

  function selectRelative(delta: number) {
    setSelectedIndex(
      (current) =>
        (Math.min(current, images.length - 1) + delta + images.length) %
        images.length,
    );
  }

  return (
    <section
      aria-label="معرض صور المنتج"
      className="min-w-0 space-y-2 md:row-span-2 md:space-y-3"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") selectRelative(-1);
        if (event.key === "ArrowRight") selectRelative(1);
      }}
    >
      <div className="relative">
        <ProductImage
          src={selected.url || undefined}
          alt={selected.alt?.trim() || name}
          aspectRatio="1 / 1"
          fit="contain"
          priority
          sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, (max-width: 1439px) 40vw, 560px"
          className="max-h-[min(70vw,20rem)] w-full md:max-h-[28rem]"
        />
        {images.length > 1 && (
          <p
            role="status"
            dir="ltr"
            className="absolute end-2 bottom-2 rounded-md bg-card px-2 py-1 text-xs font-semibold text-card-foreground shadow-sm"
          >
            <bdi dir="ltr">
              {formatNumber(safeIndex + 1)} / {formatNumber(images.length)}
            </bdi>
          </p>
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 border-input"
            aria-label="الصورة السابقة"
            onClick={() => selectRelative(-1)}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Button>
          <div
            role="group"
            aria-label="صور المنتج المصغرة"
            className="flex flex-wrap justify-center gap-2"
          >
            {images.map((image, index) => (
              <button
                key={`${image.url}-${index}`}
                type="button"
                aria-label={`عرض الصورة ${formatNumber(index + 1)}`}
                aria-current={index === safeIndex ? "true" : undefined}
                className="size-12 cursor-pointer rounded-lg border-2 border-transparent hover:border-input aria-current:border-ring sm:size-14 lg:size-16"
                onClick={() => setSelectedIndex(index)}
              >
                <ProductImage
                  src={image.url || undefined}
                  alt=""
                  aspectRatio="1 / 1"
                  fit="contain"
                  sizes="64px"
                  className="w-full rounded-md"
                />
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 border-input"
            aria-label="الصورة التالية"
            onClick={() => selectRelative(1)}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  );
}
