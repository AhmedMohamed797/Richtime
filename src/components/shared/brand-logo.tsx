import { cn } from "cn";
import { Link } from "react-router";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="Richtime، الصفحة الرئيسية"
      className={cn(
        "inline-flex aspect-3/2 h-12 w-auto max-w-full justify-self-start bg-transparent sm:h-14 lg:h-16",
        className,
      )}
    >
      <img
        src="/images/logo-light.webp"
        alt="Richtime"
        loading="lazy"
        width={336}
        height={224}
        className="block size-full object-contain dark:hidden"
      />
      {/* Match the visible artwork bounds inside the two transparent canvases. */}
      <img
        src="/images/logo-dark.webp"
        alt="Richtime"
        loading="lazy"
        width={336}
        height={224}
        className="hidden size-full translate-x-[0.5%] translate-y-[0.4%] scale-[0.927] object-contain dark:block"
      />
    </Link>
  );
}
