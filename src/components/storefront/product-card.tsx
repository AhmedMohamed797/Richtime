import { Link } from "react-router";

import { ProductImage } from "@/components/media/product-image";
import { FavoriteToggle } from "@/components/storefront/favorite-toggle";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEgp } from "@/lib/currency";
import type { PublicProductCard } from "@/lib/pagination";
import { discountPercent } from "@/lib/product-commerce";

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
  const alt = product.imageAlt?.trim() || product.name;

  return (
    <article className="relative h-full" data-product-slug={product.slug}>
      <Link
        to={`/products/${product.slug}`}
        className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
      >
        <Card className="h-full gap-3 py-3 transition-colors group-hover:border-input group-hover:bg-secondary/40 dark:group-hover:bg-accent/40 sm:gap-4 sm:py-4">
          <CardContent className="flex flex-1 flex-col gap-3 px-3 sm:px-4">
            <div className="relative">
              <ProductImage
                src={product.thumbnailUrl}
                alt={alt}
                aspectRatio="1 / 1"
                priority={priority}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="w-full"
              />
              {product.isOffer || discount !== undefined ? (
                <div className="pointer-events-none absolute end-14 start-2 top-2 flex flex-wrap gap-1.5">
                  {product.isOffer ? (
                    <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-foreground dark:bg-brand dark:text-primary-foreground">
                      عرض
                    </span>
                  ) : null}
                  {discount !== undefined ? (
                    <span className="rounded-md bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">
                      خصم {discount}%
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-1 flex-col justify-between gap-2">
              <Heading className="line-clamp-2 text-sm font-bold leading-snug sm:text-base">
                {product.name}
              </Heading>

              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-base font-extrabold sm:text-lg">
                    {formatEgp(product.price)}
                  </span>
                  {product.oldPrice !== undefined &&
                  product.oldPrice > product.price ? (
                    <del className="text-xs text-muted-foreground sm:text-sm">
                      <span className="sr-only">السعر السابق: </span>
                      {formatEgp(product.oldPrice)}
                    </del>
                  ) : null}
                </div>

                <p
                  className={`text-xs font-bold sm:text-sm ${
                    product.available ? "text-success" : "text-destructive"
                  }`}
                >
                  {product.available ? "متوفر" : "غير متوفر"}
                </p>
              </div>
            </div>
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
    <Card aria-hidden="true" className="h-full gap-3 py-3 sm:gap-4 sm:py-4">
      <CardContent className="space-y-3 px-3 sm:px-4">
        <Skeleton className="aspect-square w-full rounded-lg motion-reduce:animate-none" />
        <Skeleton className="h-4 w-4/5 motion-reduce:animate-none" />
        <Skeleton className="h-5 w-1/2 motion-reduce:animate-none" />
        <Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
      </CardContent>
    </Card>
  );
}
