import { NavLink } from "react-router";

import { catalogSections, type PublicCategories } from "@/app/catalog-sections";
import { Container } from "@/components/shared/container";

export function CategoryNavigation({
  categories,
}: {
  categories: PublicCategories | undefined;
}) {
  const sections = catalogSections(categories ?? []);
  return (
    <nav
      aria-label="الأقسام"
      className="store-nav"
      aria-busy={categories === undefined}
    >
      <Container>
        <ul>
          {sections.map(({ path, label, icon: Icon, featured }) => (
            <li key={path}>
              <NavLink to={path} end data-featured={featured || undefined}>
                <Icon size={18} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}
