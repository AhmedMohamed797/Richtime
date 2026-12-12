import { cn } from "cn";
import { NavLink } from "react-router";

import { catalogSections, type PublicCategories } from "@/app/catalog-sections";
import { Container } from "@/components/shared/container";

export function CategoryNavigation({
  categories,
}: {
  categories: PublicCategories;
}) {
  const sections = catalogSections(categories);
  return (
    <nav aria-label="الأقسام">
      <Container className="@container/categories space-y-3 pt-6 sm:space-y-4 sm:pt-8">
        <p aria-hidden="true" className="text-xl font-extrabold sm:text-2xl">
          الأقسام
        </p>
        <ul className="category-grid">
          {sections.map(({ path, label, icon: Icon, featured }) => (
            <li key={path} className="min-w-0">
              <NavLink
                to={path}
                end
                className="flex h-full min-h-19 flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-1.5 py-2 text-center text-sm font-bold leading-snug text-card-foreground hover:border-input hover:bg-secondary dark:hover:bg-accent dark:aria-[current=page]:bg-accent aria-[current=page]:border-input aria-[current=page]:bg-secondary lg:min-h-18 xl:flex-row xl:justify-start xl:gap-2 xl:px-3 xl:text-start"
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg lg:size-10",
                    featured
                      ? "bg-accent text-accent-foreground dark:bg-brand dark:text-primary-foreground"
                      : "bg-secondary text-secondary-foreground",
                  )}
                >
                  <Icon className="size-4 lg:size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 max-w-full wrap-break-word">
                  {label}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}
