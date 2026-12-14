import { Component, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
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
  const { pathname, search } = useLocation();
  const initial =
    pathname === "/search" ? (new URLSearchParams(search).get("q") ?? "") : "";
  return <SearchForm key={pathname + search} initial={initial} />;
}

function SearchForm({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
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
    <form onSubmit={handleSubmit} role="search" className="store-search">
      <Input
        type="search"
        aria-label="البحث في الكتالوج"
        placeholder="ابحث عن منتج..."
        value={query}
        onChange={handleChange}
        className="h-12 border-input text-card-foreground"
      />
      <button type="submit" aria-label="بحث">
        <Search size={22} aria-hidden="true" />
      </button>
    </form>
  );
}
