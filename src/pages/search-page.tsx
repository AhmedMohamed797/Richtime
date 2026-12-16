import { Component, type ReactNode } from "react";
import { useSearchParams } from "react-router";

import { api } from "../../convex/_generated/api";
import { PaginatedProductGrid } from "@/components/storefront/paginated-product-grid";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/content-states";
import { ProductListing } from "@/components/storefront/product-listing";
import { useDocumentMeta } from "@/lib/document-meta";
import { useBackendAvailability } from "@/providers/backend-provider";

type SearchPageBoundaryProps = {
  children: ReactNode;
};

type SearchPageBoundaryState = {
  error: boolean;
};

class SearchPageErrorBoundary extends Component<
  SearchPageBoundaryProps,
  SearchPageBoundaryState
> {
  state = { error: false };

  static getDerivedStateFromError() {
    return { error: true };
  }

  render() {
    if (this.state.error) {
      return (
        <Container className="py-7 sm:py-9">
          <EmptyState
            title="تعذّر فتح صفحة البحث"
            description="حدث خطأ غير متوقع. يمكنك إعادة تحميل الصفحة."
          />
        </Container>
      );
    }
    return this.props.children;
  }
}

function SearchPageContent() {
  const backendAvailable = useBackendAvailability();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";

  useDocumentMeta({
    title: query ? `نتائج البحث: ${query} | Richtime` : "البحث | Richtime",
    description: query
      ? `نتائج البحث عن "${query}" في كتالوج Richtime`
      : "ابحث عن المنتجات في كتالوج Richtime.",
  });

  if (!query) {
    return (
      <ProductListing title="البحث">
        <EmptyState
          title="أدخل مصطلح البحث"
          description="اكتب اسم المنتج في مربع البحث أعلى الصفحة للبدء."
        />
      </ProductListing>
    );
  }

  if (!backendAvailable) {
    return (
      <ProductListing title="البحث">
        <EmptyState
          title="الخادم غير متصل"
          description="تعذّر الاتصال بالخادم للبحث عن المنتجات حاليًا."
        />
      </ProductListing>
    );
  }

  return (
    <ProductListing title="نتائج البحث" description={`عن: "${query}"`}>
      <PaginatedProductGrid
        query={api.products.searchByName}
        args={{ text: query }}
        emptyTitle="لا توجد نتائج"
        emptyDescription="لا توجد منتجات منشورة تتطابق مع هذا المصطلح."
        headingLevel="h2"
        priorityCount={1}
        ariaLabel={`نتائج البحث عن ${query}`}
        pageSize={20}
      />
    </ProductListing>
  );
}

export function SearchPage() {
  return (
    <SearchPageErrorBoundary>
      <SearchPageContent />
    </SearchPageErrorBoundary>
  );
}
