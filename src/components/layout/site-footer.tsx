import { BrandLogo } from "@/components/shared/brand-logo";
import { Container } from "@/components/shared/container";
import { buildTelHref, buildWhatsappUrl } from "@/lib/whatsapp";
import type {
  PublicSettings,
  PublicSettingsState,
} from "@/components/layout/public-layout";

export function SiteFooter({
  settings,
  state,
}: {
  settings: PublicSettings;
  state: PublicSettingsState;
}) {
  const phone = settings?.phone?.trim();
  const whatsapp = settings?.whatsappNumber?.trim();
  const email = settings?.email?.trim();
  const phoneHref = buildTelHref(phone);
  const whatsappHref = buildWhatsappUrl(whatsapp);

  return (
    <footer className="border-t border-border bg-secondary text-secondary-foreground dark:bg-shell">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <BrandLogo />
        {state === "loading" ? null : state === "ready" ? (
          <address className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm not-italic">
            {phoneHref ? (
              <a className="hover:underline" href={phoneHref}>
                {phone}
              </a>
            ) : null}
            {whatsappHref ? (
              <a
                className="hover:underline"
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
              >
                واتساب
              </a>
            ) : null}
            {email ? (
              <a className="hover:underline" href={`mailto:${email}`}>
                {email}
              </a>
            ) : null}
            {settings?.socialLinks?.map((link) => {
              try {
                const url = new URL(link.url);
                if (url.protocol !== "https:") return null;
                return (
                  <a
                    key={`${link.label}-${link.url}`}
                    className="hover:underline"
                    href={url.toString()}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label}
                  </a>
                );
              } catch {
                return null;
              }
            })}
          </address>
        ) : state === "empty" ? null : (
          <p className="text-sm text-muted-foreground">
            تعذّر تحميل بيانات التواصل.
          </p>
        )}
      </Container>
    </footer>
  );
}
