import { Image as ImageIcon } from "lucide-react";

import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/content-states";

export function HomeBanner() {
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
            كتالوج <bdi dir="ltr">Richtime</bdi>
          </h1>
          <p className="max-w-md text-base leading-relaxed sm:text-lg">
            اختَر قسمًا لتصفّح الكتالوج.
          </p>
        </div>
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-2xl border border-dashed border-input bg-secondary px-4 py-4 text-center text-sm font-semibold text-secondary-foreground sm:min-h-32 md:flex-col">
          <ImageIcon className="size-6" aria-hidden="true" />
          <span>مساحة البانر قيد التجهيز</span>
        </div>
      </Container>
    </section>
  );
}

export function HomePage() {
  return (
    <Container className="py-7 sm:py-9">
      <section
        aria-labelledby="products-title"
        className="space-y-3 sm:space-y-4"
      >
        <h2 id="products-title" className="text-xl font-extrabold sm:text-2xl">
          المنتجات
        </h2>
        <EmptyState
          title="الكتالوج قيد التجهيز"
          description="ستظهر المنتجات هنا بعد إضافتها."
        />
      </section>
    </Container>
  );
}
