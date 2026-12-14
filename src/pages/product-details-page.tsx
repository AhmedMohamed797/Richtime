import { useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Component, useState, type ReactNode } from "react";
import { useOutletContext, useParams } from "react-router";

import { api } from "../../convex/_generated/api";
import type { PublicStorefrontContext } from "@/components/layout/public-layout";
import { ProductImage } from "@/components/media/product-image";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/content-states";
import { Container } from "@/components/shared/container";
import { PageHeading } from "@/components/shared/page-heading";
import { FavoriteToggle } from "@/components/storefront/favorite-toggle";
import { ProductShare } from "@/components/storefront/product-share";
import { RelatedProducts } from "@/components/storefront/related-products";
import { Button } from "@/components/ui/button";
import { formatEgp } from "@/lib/currency";
import { useDocumentMeta } from "@/lib/document-meta";
import { discountPercent } from "@/lib/product-commerce";
import { buildProductInquiryText, buildWhatsappUrl } from "@/lib/whatsapp";
import { useBackendAvailability } from "@/providers/backend-provider";
import { NotFoundPage } from "@/pages/placeholder-pages";

type ProductDetailsBoundaryProps = {
  slug: string;
};

type ProductDetailsBoundaryState = {
  error: boolean;
  slug: string;
};

class ProductDetailsErrorBoundary extends Component<
  { children: ReactNode },
  ProductDetailsBoundaryState
> {
  state = { error: false, slug: "" };

  static getDerivedStateFromError() {
    return { error: true };
  }

  render() {
    if (this.state.error) {
      return (
        <Container className="py-7 sm:py-9">
          <ErrorState
            title="تعذّر تحميل تفاصيل المنتج"
            description="حدث خطأ أثناء جلب بيانات المنتج. يمكنك المحاولة مرة أخرى."
            action={
              <Button
                type="button"
                variant="outline"
                className="min-h-11 border-input"
                onClick={() => window.location.reload()}
              >
                إعادة المحاولة
              </Button>
            }
          />
        </Container>
      );
    }
    return this.props.children;
  }
}

function ProductDetailsContent({ slug }: ProductDetailsBoundaryProps) {
  const backendAvailable = useBackendAvailability();
  const { settings } = useOutletContext<PublicStorefrontContext>();
  const product = useQuery(
    api.products.getBySlug,
    backendAvailable ? { slug } : "skip",
  );
  const [selectedIndex, setSelectedIndex] = useState(0);

  useDocumentMeta({
    title: product?.name,
    description: product?.description,
  });

  if (!backendAvailable) {
    return (
      <Container className="py-7 sm:py-9">
        <PageHeading title="المنتج غير متاح" />
        <EmptyState
          title="الخادم غير متصل"
          description="تعذّر الاتصال بالخادم لعرض تفاصيل المنتج حاليًا."
        />
      </Container>
    );
  }

  if (product === undefined)
    return (
      <Container className="py-7 sm:py-9">
        <LoadingState label="جارٍ تحميل تفاصيل المنتج" />
      </Container>
    );
  if (product === null) return <NotFoundPage />;

  const images = product.images.length
    ? product.images
    : [{ url: "", alt: product.name, isPrimary: true }];
  const safeIndex = Math.min(selectedIndex, images.length - 1);
  const selected = images[safeIndex];
  const discount = discountPercent(product.price, product.oldPrice);
  const inquiryUrl =
    typeof window === "undefined" ? undefined : window.location.href;
  const whatsappUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    buildProductInquiryText(product.name, inquiryUrl),
  );

  function selectRelative(delta: number) {
    setSelectedIndex(
      (current) =>
        (Math.min(current, images.length - 1) + delta + images.length) %
        images.length,
    );
  }

  return (
    <Container className="py-7 sm:py-9">
      <PageHeading title={product.name} />
      <div className="mt-6 grid gap-6 md:grid-cols-2 md:items-start lg:gap-10">
        <section
          aria-label="معرض صور المنتج"
          className="space-y-3"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") selectRelative(-1);
            if (event.key === "ArrowRight") selectRelative(1);
          }}
        >
          <ProductImage
            src={selected.url || undefined}
            alt={selected.alt?.trim() || product.name}
            aspectRatio="1 / 1"
            fit="contain"
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            className="w-full rounded-2xl"
          />
          {images.length > 1 ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="min-h-11 min-w-11 border-input"
                  aria-label="الصورة السابقة"
                  onClick={() => selectRelative(-1)}
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </Button>
                <p role="status" className="text-sm text-muted-foreground">
                  {safeIndex + 1} / {images.length}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="min-h-11 min-w-11 border-input"
                  aria-label="الصورة التالية"
                  onClick={() => selectRelative(1)}
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </Button>
              </div>
              <div
                aria-label="صور المنتج المصغرة"
                className="grid grid-cols-4 gap-2 sm:grid-cols-5"
              >
                {images.map((image, index) => (
                  <button
                    key={`${image.url}-${index}`}
                    type="button"
                    aria-label={`عرض الصورة ${index + 1}`}
                    aria-current={index === safeIndex ? "true" : undefined}
                    className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    onClick={() => setSelectedIndex(index)}
                  >
                    <ProductImage
                      src={image.url || undefined}
                      alt=""
                      aspectRatio="1 / 1"
                      fit="cover"
                      sizes="(max-width: 640px) 25vw, 10vw"
                      className={`w-full rounded-lg ${
                        index === safeIndex ? "ring-2 ring-ring" : ""
                      }`}
                    />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </section>

        <section aria-label="بيانات المنتج" className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {product.isOffer ? (
              <span className="rounded-md bg-accent px-2 py-1 text-sm font-extrabold text-accent-foreground dark:bg-brand dark:text-primary-foreground">
                عرض
              </span>
            ) : null}
            {discount !== undefined ? (
              <span className="rounded-md bg-destructive px-2 py-1 text-sm font-bold text-destructive-foreground">
                خصم {discount}%
              </span>
            ) : null}
          </div>

          <div className="space-y-1">
            <p className="text-2xl font-extrabold">
              {formatEgp(product.price)}
            </p>
            {product.oldPrice !== undefined &&
            product.oldPrice > product.price ? (
              <del className="text-sm text-muted-foreground">
                <span className="sr-only">السعر السابق: </span>
                {formatEgp(product.oldPrice)}
              </del>
            ) : null}
          </div>

          <p
            className={`font-bold ${
              product.available ? "text-success" : "text-destructive"
            }`}
          >
            {product.available ? "متوفر" : "غير متوفر"} — المتبقي:{" "}
            {product.stock}
          </p>

          <dl className="grid gap-3 rounded-xl border border-border p-4">
            <div>
              <dt className="text-sm text-muted-foreground">القسم</dt>
              <dd className="font-bold">{product.category.name}</dd>
            </div>
            {product.colors.length ? (
              <div>
                <dt className="text-sm text-muted-foreground">
                  الألوان المتاحة
                </dt>
                <dd className="font-bold">{product.colors.join("، ")}</dd>
              </div>
            ) : null}
          </dl>

          {product.description.trim() ? (
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold">الوصف</h2>
              <p className="whitespace-pre-wrap leading-relaxed">
                {product.description}
              </p>
            </div>
          ) : null}

          {product.stock > 0 ? (
            <div className="flex flex-wrap gap-3">
              {product.amazonUrl ? (
                <Button asChild className="min-h-11">
                  <a href={product.amazonUrl} target="_blank" rel="noreferrer">
                    شراء من أمازون
                  </a>
                </Button>
              ) : null}
              {product.jumiaUrl ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 border-input"
                >
                  <a href={product.jumiaUrl} target="_blank" rel="noreferrer">
                    شراء من جوميا
                  </a>
                </Button>
              ) : null}
            </div>
          ) : null}

          {whatsappUrl ? (
            <Button asChild variant="outline" className="min-h-11 border-input">
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                استفسار واتساب
              </a>
            </Button>
          ) : null}

          <div className="flex flex-wrap items-start gap-3">
            <FavoriteToggle
              productId={product.id}
              productName={product.name}
              variant="details"
            />
            <ProductShare
              key={product.slug}
              title={product.name}
              slug={product.slug}
            />
          </div>
        </section>
      </div>
      <RelatedProducts productId={product.id} />
    </Container>
  );
}

export function ProductDetailsPage() {
  const { slug } = useParams();
  return (
    <ProductDetailsErrorBoundary key={slug}>
      <ProductDetailsContent slug={slug ?? ""} />
    </ProductDetailsErrorBoundary>
  );
}
