import { ExternalLink, Mail, MessageCircle, Phone } from "lucide-react";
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

  const social = settings?.socialLinks?.filter(({ url }) => {
    try {
      return new URL(url).protocol === "https:";
    } catch {
      return false;
    }
  });
  return (
    <footer className="store-footer">
      <Container>
        <BrandLogo />
        {state === "ready" && (phoneHref || whatsappHref || email) && (
          <section>
            <h2>تواصل معنا</h2>
            <address>
              {phoneHref && (
                <a href={phoneHref}>
                  <Phone aria-hidden="true" />
                  <bdi dir="ltr">{phone}</bdi>
                </a>
              )}
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden="true" />
                  واتساب
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`}>
                  <Mail aria-hidden="true" />
                  <bdi dir="ltr">{email}</bdi>
                </a>
              )}
            </address>
          </section>
        )}
        {state === "ready" && !!social?.length && (
          <section>
            <h2>تابعنا</h2>
            <ul>
              {social.map(({ label, url }) => (
                <li key={`${label}-${url}`}>
                  <a href={new URL(url).href} target="_blank" rel="noreferrer">
                    <ExternalLink aria-hidden="true" />
                    <bdi>{label}</bdi>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(state === "error" || state === "unavailable") && (
          <p className="text-sm text-muted-foreground">
            تعذّر تحميل بيانات التواصل.
          </p>
        )}
      </Container>
    </footer>
  );
}
