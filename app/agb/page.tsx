import { pageMetadata } from "@/lib/i18n/server";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { LegalSections } from "@/components/legal/legal-sections";
import { termsSections } from "@/lib/legal/terms";

export function generateMetadata() {
  return pageMetadata("AGB und Abo · KitchenMum", "Entwurf der Nutzungs- und Abobedingungen für die KitchenMum Vorschau.");
}

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="AGB & Abo"
      description="Entwurf für die spätere Nutzung, optionale KI-Funktionen und ein mögliches KitchenMum-Plus-Abonnement."
    >
      <LegalSections sections={termsSections} />
    </LegalPageLayout>
  );
}
