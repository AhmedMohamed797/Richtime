import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import {
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Store,
} from "lucide-react";

import { AdminChromeProvider } from "@/components/admin/admin-chrome";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { AdminNav } from "@/components/admin/admin-nav";
import { currentAdminDestination } from "@/components/admin/admin-navigation";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const sidebarStorageKey = "richtime-admin-sidebar";
const compactLogo = "h-9 max-w-28 sm:h-10 sm:max-w-36 lg:h-10";

function readCollapsed() {
  try {
    return localStorage.getItem(sidebarStorageKey) === "collapsed";
  } catch {
    return false;
  }
}

export function AdminShell({
  basePath = "/admin",
  onLogout,
  isSigningOut = false,
  logoutNotice,
}: {
  basePath?: string;
  onLogout: () => Promise<void> | void;
  isSigningOut?: boolean;
  logoutNotice?: string | null;
}) {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const confirmLogout = useRef<(() => boolean) | null>(null);
  const previousPath = useRef(pathname);
  const closeReason = useRef<"navigate" | "dismiss">("dismiss");
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = currentAdminDestination(pathname, basePath);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setDrawerOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(
          sidebarStorageKey,
          next ? "collapsed" : "expanded",
        );
      } catch {
        // Preference storage can be unavailable.
      }
      return next;
    });
  }

  function handleCloseAutoFocus(event: Event) {
    event.preventDefault();
    if (closeReason.current === "navigate") {
      mainRef.current?.focus({ preventScroll: true });
    } else {
      menuRef.current?.focus();
    }
    closeReason.current = "dismiss";
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-card-foreground"
        href="#admin-main"
      >
        تخطَّ إلى المحتوى
      </a>
      <div className="flex min-h-dvh">
        <aside
          aria-label="الشريط الجانبي"
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col gap-4 border-e border-border bg-primary p-3 text-primary-foreground motion-safe:transition-[width] lg:flex dark:bg-shell dark:text-foreground",
            collapsed ? "w-[4.75rem]" : "w-64",
          )}
        >
          <BrandLogo className={cn(compactLogo, "mx-auto")} />
          <AdminNav
            id="admin-sidebar-nav"
            basePath={basePath}
            collapsed={collapsed}
            onNavigate={() => {
              closeReason.current = "navigate";
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full bg-card text-card-foreground"
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar-nav"
            onClick={toggleCollapsed}
          >
            {collapsed ? (
              <PanelRightOpen className="size-5" aria-hidden="true" />
            ) : (
              <PanelRightClose className="size-5" aria-hidden="true" />
            )}
            <span className={cn(collapsed && "sr-only")}>
              {collapsed ? "توسيع الشريط الجانبي" : "طي الشريط الجانبي"}
            </span>
          </Button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border bg-primary text-primary-foreground dark:bg-shell dark:text-foreground">
            <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
              <Button
                ref={menuRef}
                type="button"
                variant="outline"
                className="size-11 bg-card text-card-foreground lg:hidden"
                aria-expanded={drawerOpen}
                aria-controls="admin-drawer"
                onClick={() => setDrawerOpen(true)}
              >
                <Menu className="size-5" aria-hidden="true" />
                <span className="sr-only">فتح قائمة الإدارة</span>
              </Button>
              <BrandLogo className={cn(compactLogo, "lg:hidden")} />
              <p className="hidden min-w-0 truncate text-sm font-bold md:block">
                {current?.label ?? "لوحة الإدارة"}
              </p>
              <div className="ms-auto flex items-center gap-2">
                <Link
                  to="/"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-input bg-card px-2.5 text-sm font-bold text-card-foreground hover:bg-secondary dark:hover:bg-accent"
                >
                  <Store className="size-5 shrink-0" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">
                    العودة إلى المتجر
                  </span>
                </Link>
                <ThemeToggle />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 bg-card px-2.5 text-card-foreground"
                  onClick={() => {
                    if (confirmLogout.current?.() !== false) void onLogout();
                  }}
                  disabled={isSigningOut}
                  aria-busy={isSigningOut}
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span
                    className={cn(!isSigningOut && "sr-only sm:not-sr-only")}
                  >
                    {isSigningOut ? "جارٍ تسجيل الخروج..." : "تسجيل الخروج"}
                  </span>
                </Button>
              </div>
            </div>
            {logoutNotice ? (
              <p role="status" className="px-4 pb-2 text-sm font-bold">
                {logoutNotice}
              </p>
            ) : null}
          </header>
          <main
            id="admin-main"
            ref={mainRef}
            tabIndex={-1}
            className="flex-1 focus:outline-none"
          >
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
              <AdminChromeProvider
                basePath={basePath}
                confirmLogout={confirmLogout}
              >
                <Outlet />
              </AdminChromeProvider>
            </div>
          </main>
        </div>
      </div>
      <AdminDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <AdminNav
          basePath={basePath}
          onNavigate={() => {
            closeReason.current = "navigate";
            setDrawerOpen(false);
          }}
        />
      </AdminDrawer>
    </div>
  );
}
