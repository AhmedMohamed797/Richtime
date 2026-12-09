import { Link } from "react-router";

import { Container } from "@/components/shared/container";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary text-secondary-foreground">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5">
        <Link
          to="/"
          aria-label="Richtime، الصفحة الرئيسية"
          className="rounded-sm font-extrabold"
        >
          <bdi dir="ltr">Richtime</bdi>
        </Link>
        <p className="text-sm text-muted-foreground">
          ستُضاف بيانات التواصل لاحقًا.
        </p>
      </Container>
    </footer>
  );
}
