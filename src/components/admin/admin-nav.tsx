import { NavLink } from "react-router";
import { cn } from "cn";

import { adminHref, adminNavItems } from "@/components/admin/admin-navigation";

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
  return (
    <nav id={id} aria-label="تنقل الإدارة" className="min-h-0 flex-1">
      <ul className="flex flex-col gap-1">
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const href = adminHref(basePath, item.to);
          return (
            <li key={item.id}>
              <NavLink
                to={href}
                end={item.end}
                onClick={onNavigate}
                title={item.label}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold",
                    collapsed && "justify-center px-2",
                    isActive
                      ? "bg-background text-foreground dark:bg-accent"
                      : "hover:bg-background/70 dark:hover:bg-accent",
                  )
                }
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className={cn(collapsed && "sr-only")}>{item.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
