import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

export function HeaderSearchBox() {
  const { pathname, search } = useLocation();
  const initial =
    pathname === "/search" ? (new URLSearchParams(search).get("q") ?? "") : "";
  return <SearchForm key={pathname + search} initial={initial} />;
}

function SearchForm({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const navigate = useNavigate();

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form onSubmit={handleSubmit} role="search" className="store-search">
      <Input
        type="search"
        aria-label="البحث في الكتالوج"
        placeholder="ابحث عن منتج..."
        value={query}
        onChange={handleChange}
        className="h-12 border-input text-card-foreground"
      />
      <button type="submit" aria-label="بحث">
        <Search size={22} aria-hidden="true" />
      </button>
    </form>
  );
}
