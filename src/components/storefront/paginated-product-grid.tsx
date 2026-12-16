import {
  usePaginatedQuery,
  type PaginatedQueryArgs,
  type PaginatedQueryReference,
} from "convex/react";
import {
  getFunctionName,
  type FunctionReference,
  type PaginationOptions,
  type PaginationResult,
} from "convex/server";
import { Loader2, type LucideIcon } from "lucide-react";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";

import { EmptyState, ErrorState } from "@/components/shared/content-states";
import {
  ProductCard,
  ProductCardSkeleton,
  productGridClass,
} from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import {
  classifyPaginationView,
  isInvalidCursorError,
  STOREFRONT_PAGE_SIZE,
  type PublicProductCard,
} from "@/lib/pagination";
import { useBackendAvailability } from "@/providers/backend-provider";

export type StorefrontProductQuery = FunctionReference<
  "query",
  "public",
  { paginationOpts: PaginationOptions } & Record<string, unknown>,
  PaginationResult<PublicProductCard>
>;

export type PaginatedProductGridProps<Query extends StorefrontProductQuery> = {
  query: Query;
  args: PaginatedQueryArgs<Query> | "skip";
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  unavailableTitle?: string;
  unavailableDescription?: string;
  headingLevel?: "h2" | "h3";
  priorityCount?: number;
  ariaLabel?: string;
  pageSize?: number;
  loadingFallback?: ReactNode;
};

type ErrorBoundaryProps = {
  children: (resetNonce: number) => ReactNode;
  onRetryLabel?: string;
};

type ErrorBoundaryState = {
  error: unknown;
  resetNonce: number;
  didAutoRecover: boolean;
};

class PaginationErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    error: null,
    resetNonce: 0,
    didAutoRecover: false,
  };

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: unknown) {
    if (isInvalidCursorError(error) && !this.state.didAutoRecover) {
      this.setState((prev) => ({
        error: null,
        resetNonce: prev.resetNonce + 1,
        didAutoRecover: true,
      }));
    }
  }

  private handleRetry = () => {
    this.setState((prev) => ({
      error: null,
      resetNonce: prev.resetNonce + 1,
      didAutoRecover: false,
    }));
  };

  render() {
    if (this.state.error !== null) {
      const invalidCursor = isInvalidCursorError(this.state.error);
      return (
        <ErrorState
          title="تعذّر تحميل المنتجات"
          description={
            invalidCursor
              ? "تغيّرت حالة الكتالوج أثناء التصفح. أعد التحميل للبدء من أول صفحة."
              : "حدث خطأ غير متوقع أثناء جلب المنتجات. يمكنك المحاولة مرة أخرى."
          }
          action={
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-input"
              onClick={this.handleRetry}
            >
              {this.props.onRetryLabel ?? "إعادة المحاولة"}
            </Button>
          }
        />
      );
    }

    return this.props.children(this.state.resetNonce);
  }
}

function ConnectedPaginatedGrid<Query extends PaginatedQueryReference>({
  query,
  args,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  headingLevel = "h3",
  priorityCount = 0,
  ariaLabel = "قائمة المنتجات",
  pageSize = STOREFRONT_PAGE_SIZE,
  loadingFallback,
}: {
  query: Query;
  args: PaginatedQueryArgs<Query>;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  headingLevel?: "h2" | "h3";
  priorityCount?: number;
  ariaLabel?: string;
  pageSize?: number;
  loadingFallback?: ReactNode;
}) {
  const safePageSize = Math.min(40, Math.max(1, Math.trunc(pageSize)));
  const { results, status, loadMore } = usePaginatedQuery(query, args, {
    initialNumItems: safePageSize,
  });
  const cards = results as PublicProductCard[];
  const pendingClickRef = useRef(false);
  const [loadMoreSnapshot, setLoadMoreSnapshot] = useState<number | null>(null);

  useEffect(() => {
    pendingClickRef.current = false;
  }, [status, cards]);

  function handleLoadMore() {
    if (status !== "CanLoadMore" || pendingClickRef.current) return;
    pendingClickRef.current = true;
    setLoadMoreSnapshot(cards.length);
    loadMore(safePageSize);
  }

  const view = classifyPaginationView({
    backendAvailable: true,
    hasError: false,
    status,
    resultsCount: cards.length,
  });

  if (view === "loading-initial") {
    if (loadingFallback !== undefined) return loadingFallback;
    return (
      <div role="status" aria-label="جارٍ تحميل المنتجات">
        <span className="sr-only">جارٍ تحميل المنتجات</span>
        <div className={productGridClass}>
          {Array.from({ length: 4 }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </div>
    );
  }

  if (view === "empty") {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        icon={emptyIcon}
      />
    );
  }

  const loadingMore = status === "LoadingMore";
  const canLoadMore = status === "CanLoadMore";
  const emptyExtraBatch =
    canLoadMore &&
    loadMoreSnapshot !== null &&
    cards.length === loadMoreSnapshot;

  if (view === "empty-batch") {
    return (
      <div className="space-y-4">
        <EmptyState
          title="لم تظهر منتجات في هذه الدفعة"
          description="قد توجد منتجات متاحة في الدفعة التالية من الكتالوج."
          icon={emptyIcon}
        />
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-input"
            disabled={!canLoadMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                جارٍ تحميل المزيد...
              </>
            ) : (
              "تحميل المزيد"
            )}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div aria-label={ariaLabel} className={productGridClass}>
        {cards.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            headingLevel={headingLevel}
            priority={index < priorityCount}
          />
        ))}
      </div>

      {canLoadMore || loadingMore ? (
        <div className="flex flex-col items-center gap-2">
          {emptyExtraBatch ? (
            <p role="status" className="text-sm text-muted-foreground">
              لم تظهر منتجات إضافية في هذه الدفعة.
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-input"
            disabled={!canLoadMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                جارٍ تحميل المزيد...
              </>
            ) : (
              "تحميل المزيد"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function PaginatedProductGrid<Query extends StorefrontProductQuery>({
  query,
  args,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  unavailableTitle,
  unavailableDescription,
  headingLevel = "h3",
  priorityCount = 0,
  ariaLabel,
  pageSize = STOREFRONT_PAGE_SIZE,
  loadingFallback,
}: PaginatedProductGridProps<Query>) {
  const backendAvailable = useBackendAvailability();

  if (!backendAvailable) {
    return (
      <EmptyState
        title={unavailableTitle ?? emptyTitle}
        description={unavailableDescription ?? emptyDescription}
        icon={emptyIcon}
      />
    );
  }

  if (args === "skip") return null;

  const queryKey = `${getFunctionName(query)}:${JSON.stringify(args)}`;

  return (
    <PaginationErrorBoundary key={queryKey}>
      {(resetNonce) => (
        <ConnectedPaginatedGrid
          key={`${queryKey}:${resetNonce}`}
          query={query}
          args={args}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyIcon={emptyIcon}
          headingLevel={headingLevel}
          priorityCount={priorityCount}
          ariaLabel={ariaLabel}
          pageSize={pageSize}
          loadingFallback={loadingFallback}
        />
      )}
    </PaginationErrorBoundary>
  );
}
