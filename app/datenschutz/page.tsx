import { pageMetadata } from "@/lib/i18n/server";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { LegalSections } from "@/components/legal/legal-sections";
import { privacySections } from "@/lib/legal/privacy";

export function generateMetadata() {
  return pageMetadata("Datenschutzerklärung · KitchenMum", "Informationen zu Firebase, Rezepten, KI-Import und Speicherung.");
}

export default function PrivacyPage() {
  return (
    <LegalPageLayout
      title="Datenschutzerklärung"
      description="Wie KitchenMum deine Konto- und Rezeptdaten verarbeitet und welche Rechte du hast."
    >
      <LegalSections sections={privacySections} />
    </LegalPageLayout>
  );
}
