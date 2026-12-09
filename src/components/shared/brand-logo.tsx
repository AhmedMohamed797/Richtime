import { Link } from "react-router";

export function BrandLogo() {
  return (
    <Link
      to="/"
      aria-label="Richtime، الصفحة الرئيسية"
      className="inline-flex w-auto justify-self-start aspect-3/2 h-12 max-w-full sm:h-14 lg:h-16 bg-transparent"
    >
      <img
        src="/images/logo-light.png"
        alt="Richtime"
        width={1536}
        height={1024}
        className="block size-full object-contain dark:hidden"
      />
      {/* Match the visible artwork bounds inside the two transparent canvases. */}
      <img
        src="/images/logo-dark.png"
        alt="Richtime"
        width={1536}
        height={1024}
        className="hidden size-full translate-x-[0.5%] translate-y-[0.4%] scale-[0.927] object-contain dark:block"
      />
    </Link>
  );
}
