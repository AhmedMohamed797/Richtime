import { useQuery } from "convex/react";
import { Heart } from "lucide-react";
import { Component, type ReactNode } from "react";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Container } from "@/components/shared/container";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/content-states";
import { PageHeading } from "@/components/shared/page-heading";
import { ProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { useDocumentMeta } from "@/lib/document-meta";
import { useFavorites } from "@/lib/favorites";
import { useBackendAvailability } from "@/providers/backend-provider";

class FavoritesBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        title="تعذّر تحميل المفضلة"
        description="منتجاتك ما زالت محفوظة في هذا المتصفح."
        action={
          <Button onClick={() => this.setState({ failed: false })}>
            إعادة المحاولة
          </Button>
        }
      />
    );
  }
}

function FavoriteProducts({
  ids,
  remove,
}: {
  ids: string[];
  remove: (id: string) => void;
}) {
  const products = useQuery(api.products.getByIds, {
    ids: ids as Id<"products">[],
  });
  if (products === undefined)
    return <LoadingState label="جاري تحميل المفضلة" />;

  const byId = new Map<string, (typeof products)[number]>(
    products.map((product) => [product.id, product]),
  );
  return (
    <ol
      aria-label="المنتجات المفضلة"
      className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
    >
      {ids.map((id, index) => {
        const product = byId.get(id);
        return (
          <li key={id} className="min-w-0">
            {product ? (
              <ProductCard
                product={product}
                headingLevel="h2"
                priority={index < 2}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 rounded-xl border bg-card p-3 text-center text-card-foreground">
                <h2 className="font-bold">منتج غير متاح</h2>
                <Button
                  variant="outline"
                  className="h-auto min-h-11 w-full whitespace-normal"
                  aria-label={`إزالة من المفضلة، المنتج غير المتاح رقم ${index + 1}`}
                  onClick={() => remove(id)}
                >
                  إزالة من المفضلة
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function FavoritesPage() {
  const { ids, toggle } = useFavorites();
  const available = useBackendAvailability();
  useDocumentMeta({
    title: "المفضلة",
    description: "تصفّح منتجاتك المفضلة المحفوظة في هذا المتصفح على Richtime.",
  });

  return (
    <Container className="space-y-6 py-7 sm:py-9">
      <PageHeading title="المفضلة" />
      {!ids.length ? (
        <EmptyState
          icon={Heart}
          title="المفضلة فارغة"
          description="اضغط على القلب بجوار أي منتج لحفظه هنا."
        />
      ) : !available ? (
        <ErrorState
          title="الخادم غير متصل"
          description="تعذّر عرض المنتجات المفضلة حاليًا. حاول مرة أخرى لاحقًا."
        />
      ) : (
        <FavoritesBoundary key={JSON.stringify(ids)}>
          <FavoriteProducts ids={ids} remove={toggle} />
        </FavoritesBoundary>
      )}
    </Container>
  );
}
