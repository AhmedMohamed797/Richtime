import { useQuery } from "convex/react";
import { Component, type ReactNode } from "react";

import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { LoadingState } from "@/components/shared/content-states";
import { ProductCard } from "@/components/storefront/product-card";

class RelatedBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p role="status" className="mt-8 text-sm text-muted-foreground">
          تعذّر تحميل المنتجات ذات الصلة حاليًا.
        </p>
      );
    }
    return this.props.children;
  }
}

type Props = { productId: Id<"products"> };

function RelatedList({ productId }: Props) {
  const products = useQuery(api.products.listRelated, { id: productId });
  if (products === undefined) {
    return (
      <div className="mt-8">
        <LoadingState label="جاري تحميل المنتجات ذات الصلة" />
      </div>
    );
  }
  if (!products.length) return null;

  return (
    <section
      aria-labelledby="related-heading"
      className="mt-6 space-y-3 border-t border-border pt-5 md:mt-8 md:space-y-4"
    >
      <h2
        id="related-heading"
        className="text-(length:--store-section) font-bold"
      >
        منتجات ذات صلة
      </h2>
      <div className="grid auto-rows-fr grid-cols-1 gap-3 min-[320px]:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function RelatedProducts({ productId }: Props) {
  return (
    <RelatedBoundary key={productId}>
      <RelatedList productId={productId} />
    </RelatedBoundary>
  );
}
