import { Heart, Search } from "lucide-react";
import { Link, NavLink } from "react-router";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Container } from "@/components/shared/container";
import { Input } from "@/components/ui/input";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-primary text-primary-foreground">
      <Container className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-8 md:py-4">
        <Link
          to="/"
          aria-label="Richtime، الصفحة الرئيسية"
          className="w-fit rounded-sm text-2xl font-extrabold tracking-tight"
        >
          <bdi dir="ltr">Richtime</bdi>
        </Link>

        <div className="relative col-span-2 row-start-2 mx-auto w-full max-w-lg md:col-span-1 md:row-auto">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="البحث في الكتالوج، قيد التجهيز"
            placeholder="البحث قيد التجهيز"
            className="h-11 rounded-xl border-input bg-card ps-9 text-card-foreground disabled:bg-secondary disabled:opacity-100 dark:disabled:bg-secondary"
            disabled
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <NavLink
            to="/favorites"
            aria-label="المفضلة"
            title="المفضلة"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-input bg-card px-2.5 text-sm font-bold text-card-foreground hover:bg-secondary aria-[current=page]:bg-secondary sm:px-3"
          >
            <Heart className="size-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">المفضلة</span>
          </NavLink>
          <ThemeToggle />
        </div>
      </Container>
    </header>
  );
}
