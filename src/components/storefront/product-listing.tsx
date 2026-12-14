import type { ReactNode } from "react";
import { Container } from "@/components/shared/container";

export function ProductListing({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Container className="max-w-(--store-max)! space-y-3 pt-4 pb-7 md:space-y-4 md:pt-5">
      <header className="space-y-1 text-start wrap-anywhere">
        <h1 className="text-(length:--store-page) leading-snug font-bold">
          {title}
        </h1>
        {description?.trim() && (
          <p className="text-sm text-muted-foreground md:text-base">
            {description}
          </p>
        )}
      </header>
      {children}
    </Container>
  );
}
