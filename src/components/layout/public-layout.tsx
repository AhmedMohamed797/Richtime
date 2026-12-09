import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";

import { CategoryNavigation } from "@/components/layout/category-navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { HomeBanner } from "@/pages/home-page";

export function PublicLayout() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-card-foreground"
        href="#main-content"
      >
        تخطَّ إلى المحتوى
      </a>
      <SiteHeader />
      <main
        id="main-content"
        className="flex-1 focus:outline-none"
        ref={main}
        tabIndex={-1}
      >
        {pathname === "/" && <HomeBanner />}
        <CategoryNavigation />
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
