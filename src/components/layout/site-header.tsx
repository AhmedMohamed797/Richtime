import { Heart } from "lucide-react";
import { NavLink } from "react-router";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Container } from "@/components/shared/container";
import { HeaderSearchBox } from "@/components/storefront/header-search-box";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-primary text-primary-foreground dark:bg-shell dark:text-foreground">
      <Container className="store-top">
        <BrandLogo />

        <HeaderSearchBox />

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
          <ThemeToggle storefront />
        </div>
      </Container>
    </header>
  );
}
