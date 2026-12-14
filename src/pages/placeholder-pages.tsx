import { ArrowLeft, type LucideIcon } from "lucide-react";
import { useQuery } from "convex/react";
import { Link, useOutletContext, useParams } from "react-router";

import { api } from "../../convex/_generated/api";
import type { PublicStorefrontContext } from "@/components/layout/public-layout";
import { ProductImage } from "@/components/media/product-image";
import { Container } from "@/components/shared/container";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/content-states";
import { PageHeading } from "@/components/shared/page-heading";
import { PaginatedProductGrid } from "@/components/storefront/paginated-product-grid";
import { Button } from "@/components/ui/button";
import { useDocumentMeta } from "@/lib/document-meta";

export function PlaceholderPage({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
}) {
  return (
    <Container className="space-y-5 py-7 sm:py-9">
      <PageHeading title={title} />
      <EmptyState title="قيد التجهيز" description={description} icon={icon} />
    </Container>
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const { categories } = useOutletContext<PublicStorefrontContext>();
  const category = useQuery(api.categories.getBySlug, { slug: slug ?? "" });

  useDocumentMeta({
    title: category?.name,
    description: category?.description,
  });

  if (!categories || category === undefined)
    return <LoadingState label="جارٍ تحميل القسم" />;
  if (category === null) return <NotFoundPage />;

  return (
    <Container className="space-y-6 py-7 sm:py-9">
      <header className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(14rem,20rem)] md:items-center">
        <PageHeading title={category.name} description={category.description} />
        {category.imageUrl ? (
          <ProductImage
            src={category.imageUrl}
            alt={category.description?.trim() || `صورة قسم ${category.name}`}
            aspectRatio="16 / 9"
            fit="cover"
            sizes="(max-width: 768px) 100vw, 320px"
            className="w-full rounded-2xl"
          />
        ) : null}
      </header>
      <PaginatedProductGrid
        query={api.products.listByCategory}
        args={{ slug: category.slug }}
        emptyTitle="لا توجد منتجات في هذا القسم"
        emptyDescription="سيظهر هذا القسم بعد إضافة منتجات منشورة إليه."
        unavailableTitle="المنتجات غير متاحة"
        unavailableDescription="تعذّر الاتصال بالخادم لعرض منتجات هذا القسم حاليًا."
        headingLevel="h2"
        ariaLabel={`منتجات قسم ${category.name}`}
        pageSize={20}
      />
    </Container>
  );
}

export function OffersPage() {
  useDocumentMeta({
    title: "العروض",
    description: "تصفح جميع المنتجات المعروضة في كتالوج Richtime.",
  });

  return (
    <Container className="space-y-5 py-7 sm:py-9">
      <PageHeading title="العروض" />
      <PaginatedProductGrid
        query={api.products.listOffers}
        args={{}}
        emptyTitle="لا توجد عروض حاليًا"
        emptyDescription="ستظهر العروض هنا عند إضافة منتجات عليها عرض."
        unavailableTitle="العروض غير متاحة"
        unavailableDescription="تعذّر الاتصال بالخادم لعرض العروض حاليًا."
        headingLevel="h2"
        priorityCount={4}
        ariaLabel="قائمة العروض"
        pageSize={20}
      />
    </Container>
  );
}

export function NotFoundPage() {
  return (
    <Container className="space-y-5 py-7 sm:py-9">
      <PageHeading title="الصفحة غير موجودة" />
      <ErrorState
        title="تعذّر فتح الرابط"
        description="تأكد من الرابط أو ارجع إلى الصفحة الرئيسية."
        action={
          <Button asChild variant="outline" className="min-h-11 border-input">
            <Link to="/">
              <ArrowLeft
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
              العودة إلى الرئيسية
            </Link>
          </Button>
        }
      />
    </Container>
  );
}
