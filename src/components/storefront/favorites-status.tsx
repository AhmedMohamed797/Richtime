import { useEffect } from "react";

import { useFavorites } from "@/lib/favorites";

/** Single polite live region announcing favorite feedback across the storefront. */
export function FavoritesStatus() {
  const { notice, clearNotice } = useFavorites();

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => clearNotice(), 6000);
    return () => window.clearTimeout(timer);
  }, [notice, clearNotice]);

  return (
    <div role="status" aria-live="polite" data-testid="favorites-status">
      {notice && (
        <div
          key={notice.id}
          className="pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl border border-border bg-card px-4 py-3 text-center text-sm font-bold shadow-lg"
        >
          {notice.message}
        </div>
      )}
    </div>
  );
}
