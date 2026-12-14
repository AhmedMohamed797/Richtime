import { Image as ImageIcon } from "lucide-react";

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

  return (
    <section
      aria-labelledby="home-title"
      className="bg-primary text-primary-foreground dark:bg-shell dark:text-foreground"
    >
      <Container className="grid items-center gap-5 py-7 sm:py-10 md:grid-cols-[1fr_minmax(16rem,0.64fr)] md:gap-10 lg:py-12">
        <div className="space-y-2 sm:space-y-3">
          <h1
            id="home-title"
            className="text-4xl font-extrabold leading-tight lg:text-6xl"
          >
            {state === "loading" ? (
              <Skeleton className="h-12 w-64 max-w-full motion-reduce:animate-none" />
            ) : state === "error" || state === "unavailable" ? (
              "تعذّر تحميل البانر"
            ) : title ? (
              title
            ) : (
              <>
                كتالوج <bdi dir="ltr">Richtime</bdi>
              </>
            )}
          </h1>
          <p className="max-w-md text-base leading-relaxed sm:text-lg">
            {state === "loading"
              ? "جارٍ تحميل إعدادات الموقع..."
              : state === "error" || state === "unavailable"
                ? "يتوفر الكتالوج، وقد تتأخر بيانات التواصل مؤقتًا."
                : "اختَر قسمًا لتصفّح الكتالوج."}
          </p>
        </div>
        {state === "loading" ? (
          <Skeleton
            aria-hidden="true"
            className="aspect-video w-full rounded-2xl motion-reduce:animate-none"
          />
        ) : state === "ready" && imageUrl ? (
          <ProductImage
            src={imageUrl}
            alt={alt || title || "بانر Richtime"}
            aspectRatio="16 / 9"
            fit="contain"
            priority
            sizes="(max-width: 768px) 100vw, 40vw"
            className="w-full rounded-2xl"
          />
        ) : state === "ready" ? null : state === "empty" ? null : (
          <div className="flex aspect-video items-center justify-center gap-2 rounded-2xl border border-dashed border-input bg-secondary px-4 py-4 text-center text-sm font-semibold text-secondary-foreground">
            <ImageIcon className="size-6" aria-hidden="true" />
            <span>البانر غير متاح حاليًا</span>
          </div>
        )}
      </Container>
    </section>
  );
}

export function HomePage() {
  useDocumentMeta({
    title: "الصفحة الرئيسية",
    description: "تصفح أحدث المنتجات والعروض في كتالوج Richtime.",
  });

  return (
    <Container className="space-y-8 py-7 sm:py-9">
      <section
        aria-labelledby="offers-title"
        className="space-y-3 sm:space-y-4"
      >
        <h2 id="offers-title" className="text-xl font-extrabold sm:text-2xl">
          العروض
        </h2>
        <PaginatedProductGrid
          query={api.products.listOffers}
          args={{}}
          emptyTitle="لا توجد عروض حاليًا"
          emptyDescription="ستظهر العروض هنا عند إضافة منتجات عليها عرض."
          unavailableTitle="العروض غير متاحة"
          unavailableDescription="تعذّر الاتصال بالخادم لعرض العروض حاليًا."
          headingLevel="h3"
          priorityCount={4}
          ariaLabel="قائمة العروض"
          pageSize={20}
        />
      </section>
      <section
        aria-labelledby="products-title"
        className="space-y-3 sm:space-y-4"
      >
        <h2 id="products-title" className="text-xl font-extrabold sm:text-2xl">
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
          priorityCount={4}
          ariaLabel="أحدث المنتجات"
          pageSize={20}
        />
      </section>
    </Container>
  );
}
