import { useQuery } from "convex/react";
import { Component, type ReactNode } from "react";
import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";

import { api } from "../../../convex/_generated/api";
import { initialCategories } from "../../../shared/categories";
import type { FunctionReturnType } from "convex/server";
import type { PublicCategories } from "@/app/catalog-sections";
import { CategoryNavigation } from "@/components/layout/category-navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { FavoritesStatus } from "@/components/storefront/favorites-status";
import { HomeBanner } from "@/pages/home-page";
import { useBackendAvailability } from "@/providers/backend-provider";
import "@/styles/storefront.css";

export type PublicSettings =
  FunctionReturnType<typeof api.settings.getPublic> | undefined;
export type PublicSettingsState =
  "loading" | "empty" | "ready" | "error" | "unavailable";
export type PublicStorefrontContext = {
  categories: PublicCategories | undefined;
  settings: PublicSettings;
  settingsState: PublicSettingsState;
};

class PublicLayoutErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <Storefront
          categories={initialCategories}
          settings={null}
          settingsState="error"
        />
      );
    }
    return this.props.children;
  }
}

export function PublicLayout() {
  const available = useBackendAvailability();
  return available ? (
    <PublicLayoutErrorBoundary>
      <ConnectedLayout />
    </PublicLayoutErrorBoundary>
  ) : (
    <Storefront
      categories={initialCategories}
      settings={null}
      settingsState="unavailable"
    />
  );
}

function ConnectedLayout() {
  const categories = useQuery(api.categories.listPublic, {});
  const settings = useQuery(api.settings.getPublic, {});
  return (
    <Storefront
      categories={categories}
      settings={settings}
      settingsState={
        settings === undefined
          ? "loading"
          : settings === null
            ? "empty"
            : "ready"
      }
    />
  );
}

function Storefront({
  categories,
  settings,
  settingsState,
}: {
  categories: PublicCategories | undefined;
  settings: PublicSettings;
  settingsState: PublicSettingsState;
}) {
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
    <div className="storefront flex min-h-dvh flex-col">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-card-foreground"
        href="#main-content"
      >
        تخطَّ إلى المحتوى
      </a>
      <SiteHeader />
      <CategoryNavigation categories={categories} />
      <main
        id="main-content"
        className="flex-1 focus:outline-none"
        ref={main}
        tabIndex={-1}
      >
        {pathname === "/" && (
          <HomeBanner settings={settings} state={settingsState} />
        )}
        <Outlet
          context={
            {
              categories,
              settings,
              settingsState,
            } satisfies PublicStorefrontContext
          }
        />
      </main>
      {(pathname !== "/" || settingsState !== "loading") && (
        <SiteFooter settings={settings} state={settingsState} />
      )}
      <FavoritesStatus />
    </div>
  );
}
