import { BrandLogo } from "@/components/shared/brand-logo";
import { Container } from "@/components/shared/container";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary text-secondary-foreground dark:bg-shell">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5">
        <BrandLogo />
        <p className="text-sm text-muted-foreground">
          ستُضاف بيانات التواصل لاحقًا.
        </p>
      </Container>
    </footer>
  );
}
