import { Link, useLocation } from "react-router";
import { cn } from "cn";

import {
  adminHref,
  adminNavItems,
  currentAdminDestination,
} from "@/components/admin/admin-navigation";

export function AdminNav({
  basePath,
  collapsed = false,
  onNavigate,
  id,
}: {
  basePath: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  id?: string;
}) {
  const { pathname } = useLocation();
  const current = currentAdminDestination(pathname, basePath);
  return (
    <nav id={id} aria-label="تنقل الإدارة" className="min-h-0 flex-1">
      <ul className="flex flex-col gap-1">
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const href = adminHref(basePath, item.to);
          const active = current?.id === item.id;
          return (
            <li key={item.id}>
              <Link
                to={href}
                onClick={onNavigate}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold",
                  collapsed && "justify-center px-2",
                  active
                    ? "bg-background text-foreground dark:bg-accent"
                    : "hover:bg-background/70 dark:hover:bg-accent",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className={cn(collapsed && "sr-only")}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
