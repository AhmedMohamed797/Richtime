import { useQuery } from "convex/react";
import { ExternalLink, MessageCircle } from "lucide-react";
import { Component, type ReactNode } from "react";
import { useOutletContext, useParams } from "react-router";

import { api } from "../../convex/_generated/api";
import type { PublicStorefrontContext } from "@/components/layout/public-layout";
import { ProductGallery } from "@/components/storefront/product-gallery";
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
import { formatNumber, formatPercent } from "@/lib/numbers";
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

  const discount = discountPercent(product.price, product.oldPrice);
  const inquiryUrl =
    typeof window === "undefined" ? undefined : window.location.href;
  const whatsappUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    buildProductInquiryText(product.name, inquiryUrl),
  );

  return (
    <Container className="max-w-(--store-max)! py-4 md:py-6">
      <div className="grid min-w-0 items-start gap-4 wrap-anywhere md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_17rem] xl:gap-x-8">
        <ProductGallery name={product.name} images={product.images} />
        <section aria-label="بيانات المنتج" className="min-w-0 space-y-2">
          <p className="text-sm text-muted-foreground">
            <span className="sr-only">القسم </span>
            {product.category.name}
          </p>
          <h1 className="text-(length:--store-page) leading-snug font-bold">
            {product.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-(length:--store-detail-price) leading-snug font-extrabold tabular-nums">
              {formatEgp(product.price)}
            </p>
            {product.oldPrice !== undefined &&
              product.oldPrice > product.price && (
                <del className="text-sm text-muted-foreground">
                  <span className="sr-only">السعر السابق: </span>
                  {formatEgp(product.oldPrice)}
                </del>
              )}
            {discount !== undefined && discount > 0 ? (
              <span className="store-badge">
                خصم <bdi dir="ltr">{formatPercent(discount)}</bdi>
              </span>
            ) : product.isOffer ? (
              <span className="rounded-md bg-brand px-2 py-1 text-sm font-bold text-primary-foreground">
                عرض
              </span>
            ) : null}
          </div>
          <p
            className={`font-bold ${product.available ? "text-success" : "text-destructive"}`}
          >
            {product.available ? "متوفر" : "غير متوفر"}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              — المتبقي: <bdi dir="ltr">{formatNumber(product.stock)}</bdi>
            </span>
          </p>
        </section>

        <section
          aria-label="خيارات المنتج"
          className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-3 shadow-sm md:col-start-2 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:p-4"
        >
          {product.stock > 0 && (product.amazonUrl || product.jumiaUrl) && (
            <div className="grid gap-2">
              <h2 className="hidden text-lg font-bold lg:block">
                خيارات الشراء
              </h2>
              {product.amazonUrl && (
                <Button asChild className="min-h-11 w-full">
                  <a href={product.amazonUrl} target="_blank" rel="noreferrer">
                    شراء من أمازون <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
              {product.jumiaUrl && (
                <Button
                  asChild
                  variant={product.amazonUrl ? "outline" : "default"}
                  className="min-h-11 w-full border-input font-bold"
                >
                  <a href={product.jumiaUrl} target="_blank" rel="noreferrer">
                    شراء من جوميا <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          )}
          {whatsappUrl && (
            <Button
              asChild
              variant="outline"
              className="min-h-11 w-full border-input font-bold text-success"
            >
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle aria-hidden="true" /> استفسار واتساب
              </a>
            </Button>
          )}
          <div className="grid items-start gap-2 border-t border-border pt-3 min-[375px]:grid-cols-2 lg:grid-cols-1">
            <FavoriteToggle
              productId={product.id}
              productName={product.name}
              variant="details"
              className="w-full min-[375px]:max-lg:gap-1 min-[375px]:max-lg:px-1 min-[375px]:max-lg:text-[13px]"
            />
            <ProductShare
              key={product.slug}
              title={product.name}
              slug={product.slug}
            />
          </div>
        </section>

        {(product.colors.length > 0 || product.description.trim()) && (
          <section
            aria-label="تفاصيل المنتج"
            className="min-w-0 space-y-4 border-t border-border pt-4 md:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-2"
          >
            {product.colors.length > 0 && (
              <div className="space-y-1">
                <h2 className="text-base font-bold">الألوان المتاحة</h2>
                <p className="text-sm leading-relaxed">
                  {product.colors.join("، ")}
                </p>
              </div>
            )}
            {product.description.trim() && (
              <div className="space-y-1">
                <h2 className="text-base font-bold">الوصف</h2>
                <p className="leading-relaxed whitespace-pre-wrap">
                  {product.description}
                </p>
              </div>
            )}
          </section>
        )}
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
