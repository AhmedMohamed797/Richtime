import { Heart } from "lucide-react";
import { NavLink } from "react-router";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Container } from "@/components/shared/container";
import { HeaderSearchBox } from "@/pages/search-page";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-primary text-primary-foreground dark:bg-shell dark:text-foreground">
      <Container className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-8 md:py-4">
        <BrandLogo />

        <div className="relative col-span-2 row-start-2 mx-auto w-full max-w-lg md:col-span-1 md:row-auto">
          <HeaderSearchBox />
        </div>

        <div className="flex items-center justify-end gap-2">
          <NavLink
            to="/favorites"
            aria-label="المفضلة"
            title="المفضلة"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-input bg-card px-2.5 text-sm font-bold text-card-foreground hover:bg-secondary dark:hover:bg-accent dark:aria-[current=page]:bg-accent aria-[current=page]:bg-secondary sm:px-3"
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
