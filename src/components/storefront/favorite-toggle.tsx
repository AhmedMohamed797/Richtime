import { Heart } from "lucide-react";

import { useFavorites } from "@/lib/favorites";

export type FavoriteToggleProps = {
  productId: string;
  productName: string;
  variant?: "card" | "details";
  className?: string;
};

export function FavoriteToggle({
  productId,
  productName,
  variant = "details",
  className = "",
}: FavoriteToggleProps) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(productId);
  const label = active
    ? `إزالة ${productName} من المفضلة`
    : `إضافة ${productName} إلى المفضلة`;

  return (
    <button
      type="button"
      data-favorite-id={productId}
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={(event) => {
        // Never let the control follow the surrounding product link.
        event.preventDefault();
        event.stopPropagation();
        toggle(productId);
      }}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-lg border transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "hover:text-destructive",
        variant === "card"
          ? "absolute end-5 top-5 z-10 size-10 rounded-full border-input bg-background/90 shadow-sm backdrop-blur sm:top-6"
          : "min-h-11 border-input bg-background px-3 text-sm font-bold",
        active ? "text-destructive" : "text-muted-foreground",
        className,
      ].join(" ")}
    >
      <Heart
        aria-hidden="true"
        className="size-5 shrink-0"
        fill={active ? "currentColor" : "none"}
      />
      {variant === "details" ? (
        <span>{active ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}</span>
      ) : null}
    </button>
  );
}
