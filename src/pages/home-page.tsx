import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductImage } from "@/components/media/product-image";
import { PaginatedProductGrid } from "@/components/storefront/paginated-product-grid";
import { useDocumentMeta } from "@/lib/document-meta";
import { api } from "../../convex/_generated/api";
import type {
  PublicSettings,
  PublicSettingsState,
} from "@/components/layout/public-layout";

export function HomeBanner({
  settings,
  state,
}: {
  settings: PublicSettings;
  state: PublicSettingsState;
}) {
  const title = settings?.bannerTitle?.trim();
  const imageUrl = settings?.bannerImageUrl?.trim();
  const alt = settings?.bannerAlt?.trim();

  const loading = state === "loading";
  const unavailable = state === "error" || state === "unavailable";
  const showMedia = loading || (state === "ready" && !!imageUrl);
  const imageOnly = state === "ready" && !!imageUrl && !title;

  return (
    <Container className="max-w-(--store-max) pt-3 md:pt-5">
      <section
        aria-labelledby="home-title"
        className={`grid items-center rounded-lg border border-border bg-primary text-foreground dark:bg-shell ${showMedia && !imageOnly ? "sm:grid-cols-[minmax(0,1fr)_min(52%,28rem)]" : ""}`}
      >
        {imageOnly ? (
          <h1 id="home-title" className="sr-only">
            كتالوج Richtime
          </h1>
        ) : (
          <div className="min-w-0 space-y-1 px-4 py-3 sm:px-6 sm:py-5 lg:px-8">
            <h1
              id="home-title"
              aria-label={loading ? "كتالوج Richtime" : undefined}
              className="text-(length:--store-page) font-extrabold leading-snug text-balance wrap-anywhere"
            >
              {loading ? (
                <Skeleton
                  aria-hidden="true"
                  className="h-8 w-56 max-w-full motion-reduce:animate-none"
                />
              ) : unavailable ? (
                "تعذّر تحميل البانر"
              ) : (
                title || (
                  <>
                    كتالوج <bdi dir="ltr">Richtime</bdi>
                  </>
                )
              )}
            </h1>
            {loading ? (
              <p role="status" className="text-sm">
                جارٍ تحميل إعدادات الموقع...
              </p>
            ) : unavailable ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                يتوفر الكتالوج، وقد تتأخر بيانات التواصل مؤقتًا.
              </p>
            ) : (
              <p
                className={`text-sm leading-relaxed text-muted-foreground md:text-base ${showMedia ? "hidden sm:block" : ""}`}
              >
                اختَر قسمًا لتصفّح الكتالوج.
              </p>
            )}
          </div>
        )}
        {loading ? (
          <Skeleton
            aria-hidden="true"
            className="aspect-video max-h-72 w-full motion-reduce:animate-none"
          />
        ) : showMedia ? (
          <ProductImage
            src={imageUrl}
            alt={alt || title || "بانر Richtime"}
            fallbackLabel="البانر غير متاح حاليًا"
            aspectRatio="16 / 9"
            fit="contain"
            priority
            className={`w-full max-h-72 border-none ${imageOnly ? "" : "rounded-t-none sm:rounded-s-none sm:rounded-e-lg"}`}
          />
        ) : null}
      </section>
    </Container>
  );
}

const homeLoading = (
  <div className="home-loading" role="status" aria-label="جارٍ تحميل المنتجات">
    <Skeleton className="h-8 w-32 motion-reduce:animate-none" />
    <Skeleton className="mt-3 h-52 w-full motion-reduce:animate-none" />
  </div>
);

export function HomePage() {
  useDocumentMeta({
    title: "الصفحة الرئيسية",
    description: "تصفح أحدث المنتجات والعروض في كتالوج Richtime.",
  });

  return (
    <Container className="home-catalog max-w-(--store-max) space-y-6 pb-8 pt-3 md:space-y-8 md:pb-10 md:pt-4">
      <section
        aria-labelledby="offers-title"
        className="space-y-2 md:space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2
            id="offers-title"
            className="text-(length:--store-section) font-bold"
          >
            العروض
          </h2>
          <Link
            to="/offers"
            className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-(--store-link) hover:underline"
          >
            كل العروض
            <ArrowLeft aria-hidden="true" size={16} />
          </Link>
        </div>
        <PaginatedProductGrid
          query={api.products.listOffers}
          args={{}}
          emptyTitle="لا توجد عروض حاليًا"
          emptyDescription="ستظهر العروض هنا عند إضافة منتجات عليها عرض."
          unavailableTitle="العروض غير متاحة"
          unavailableDescription="تعذّر الاتصال بالخادم لعرض العروض حاليًا."
          headingLevel="h3"
          ariaLabel="قائمة العروض"
          pageSize={20}
          loadingFallback={homeLoading}
        />
      </section>
      <section
        aria-labelledby="products-title"
        className="space-y-3 border-t border-border pt-5 md:space-y-4 md:pt-6"
      >
        <h2
          id="products-title"
          className="text-(length:--store-section) font-bold"
        >
          أحدث المنتجات
        </h2>
        <PaginatedProductGrid
          query={api.products.listLatest}
          args={{}}
          emptyTitle="لا توجد منتجات منشورة"
          emptyDescription="سيظهر الكتالوج هنا بعد إضافة منتجات منشورة."
          unavailableTitle="الكتالوج غير متاح"
          unavailableDescription="تعذّر الاتصال بالخادم لعرض المنتجات حاليًا."
          headingLevel="h3"
          ariaLabel="أحدث المنتجات"
          pageSize={20}
          loadingFallback={homeLoading}
        />
      </section>
    </Container>
  );
}
