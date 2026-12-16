import { Link } from "react-router";

import { ProductImage } from "@/components/media/product-image";
import { FavoriteToggle } from "@/components/storefront/favorite-toggle";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEgp } from "@/lib/currency";
import { formatPercent } from "@/lib/numbers";
import type { PublicProductCard } from "@/lib/pagination";
import { discountPercent } from "@/lib/product-commerce";

export const productGridClass =
  "grid auto-rows-fr grid-cols-1 gap-3 min-[320px]:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5";

export type ProductCardProps = {
  product: PublicProductCard;
  headingLevel?: "h2" | "h3";
  priority?: boolean;
};

export function ProductCard({
  product,
  headingLevel = "h3",
  priority = false,
}: ProductCardProps) {
  const Heading = headingLevel;
  const discount = discountPercent(product.price, product.oldPrice);
  const promotion =
    discount && discount > 0 ? (
      <>
        خصم <bdi dir="ltr">{formatPercent(discount)}</bdi>
      </>
    ) : product.isOffer ? (
      "عرض"
    ) : null;
  const alt = product.imageAlt?.trim() || product.name;

  return (
    <article
      className="relative h-full min-w-0"
      data-product-slug={product.slug}
    >
      <Link
        to={`/products/${product.slug}`}
        className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
      >
        <Card className="h-full gap-0 py-0">
          <div className="relative">
            <ProductImage
              src={product.thumbnailUrl}
              alt={alt}
              aspectRatio="1 / 1"
              priority={priority}
              sizes="(max-width: 319px) 100vw, (max-width: 767px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 25vw, (max-width: 1439px) 20vw, 264px"
              className="w-full rounded-none border-0"
            />
            {promotion && (
              <span
                className={`absolute start-2 top-2 max-w-[calc(100%-4.25rem)] rounded-md px-1.5 py-1 text-xs font-bold wrap-anywhere md:px-2 ${discount ? "bg-destructive text-destructive-foreground" : "bg-accent text-accent-foreground dark:bg-brand dark:text-primary-foreground"}`}
              >
                {promotion}
              </span>
            )}
          </div>
          <CardContent className="flex flex-1 flex-col gap-1 px-2.5 py-2.5 wrap-anywhere md:p-3">
            <Heading
              title={product.name}
              className="line-clamp-2 min-h-[3em] text-(length:--store-name) leading-normal font-semibold group-hover:text-(--store-link) group-focus-visible:underline"
            >
              {product.name}
            </Heading>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-(length:--store-price) leading-snug font-extrabold tabular-nums">
                {formatEgp(product.price)}
              </span>
              {product.oldPrice !== undefined &&
                product.oldPrice > product.price && (
                  <del className="text-(length:--store-meta) text-muted-foreground">
                    <span className="sr-only">السعر السابق: </span>
                    {formatEgp(product.oldPrice)}
                  </del>
                )}
            </div>
            <p
              className={`mt-auto text-(length:--store-meta) font-bold ${product.available ? "text-success" : "text-destructive"}`}
            >
              {product.available ? "متوفر" : "غير متوفر"}
            </p>
          </CardContent>
        </Card>
      </Link>
      <FavoriteToggle
        variant="card"
        productId={product.id}
        productName={product.name}
      />
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <Card aria-hidden="true" className="h-full gap-0 py-0">
      <Skeleton className="aspect-square w-full rounded-none motion-reduce:animate-none" />
      <CardContent className="space-y-3 p-2.5 md:p-3">
        <Skeleton className="h-5 w-full motion-reduce:animate-none" />
        <Skeleton className="h-4 w-4/5 motion-reduce:animate-none" />
        <Skeleton className="h-6 w-1/2 motion-reduce:animate-none" />
        <Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
      </CardContent>
    </Card>
  );
}
