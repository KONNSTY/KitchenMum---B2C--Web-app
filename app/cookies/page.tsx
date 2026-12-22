import { pageMetadata, requestLanguage } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { LegalSections } from "@/components/legal/legal-sections";
import { CookieSettingsButton } from "@/components/cookie-consent-provider";
import { cookieSections } from "@/lib/legal/cookies";

export function generateMetadata() {
  return pageMetadata("Cookie-Einstellungen · KitchenMum", "Cookie- und lokale Speichereinstellungen für die KitchenMum Vorschau.");
}

export default async function CookiesPage() {
  const t = translator(await requestLanguage());
  return (
    <LegalPageLayout
      title="Cookies & lokale Speicherung"
      description="Die Vorschau erklärt transparent, welche Browserdaten sie verwendet und wie du deine Auswahl ändern kannst."
    >
      <div className="cookie-page-action">
        <div>
          <span className="eyebrow">{t("Deine Kontrolle")}</span>
          <h2>{t("Auswahl jederzeit öffnen")}</h2>
          <p>{t("Die Optionen Statistik und Marketing haben noch keine technische Wirkung, weil keine entsprechenden Dienste verbunden sind.")}</p>
        </div>
        <CookieSettingsButton className="btn-primary">{t("Einstellungen öffnen")}</CookieSettingsButton>
      </div>
      <LegalSections sections={cookieSections} />
    </LegalPageLayout>
  );
}
