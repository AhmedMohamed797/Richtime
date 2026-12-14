import { Component, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Search } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { PaginatedProductGrid } from "@/components/storefront/paginated-product-grid";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/content-states";
import { PageHeading } from "@/components/shared/page-heading";
import { Input } from "@/components/ui/input";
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
      <Container className="space-y-6 py-7 sm:py-9">
        <PageHeading title="البحث" />
        <EmptyState
          title="أدخل مصطلح البحث"
          description="اكتب اسم المنتج في مربع البحث أعلى الصفحة للبدء."
        />
      </Container>
    );
  }

  if (!backendAvailable) {
    return (
      <Container className="py-7 sm:py-9">
        <PageHeading title="البحث" />
        <EmptyState
          title="الخادم غير متصل"
          description="تعذّر الاتصال بالخادم للبحث عن المنتجات حاليًا."
        />
      </Container>
    );
  }

  return (
    <Container className="space-y-6 py-7 sm:py-9">
      <PageHeading title="نتائج البحث" description={`عن: "${query}"`} />
      <PaginatedProductGrid
        query={api.products.searchByName}
        args={{ text: query }}
        emptyTitle="لا توجد نتائج"
        emptyDescription="لا توجد منتجات منشورة تتطابق مع هذا المصطلح."
        headingLevel="h3"
        ariaLabel={`نتائج البحث عن ${query}`}
        pageSize={20}
      />
    </Container>
  );
}

export function SearchPage() {
  return (
    <SearchPageErrorBoundary>
      <SearchPageContent />
    </SearchPageErrorBoundary>
  );
}

export function HeaderSearchBox() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className="relative col-span-2 row-start-2 mx-auto w-full max-w-lg md:col-span-1 md:row-auto"
    >
      <Search
        className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label="البحث في الكتالوج"
        placeholder="ابحث عن منتج..."
        value={query}
        onChange={handleChange}
        className="h-11 rounded-xl border-input bg-card ps-9 text-card-foreground dark:disabled:bg-popover"
      />
    </form>
  );
}
