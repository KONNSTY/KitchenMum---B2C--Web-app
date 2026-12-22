import { pageMetadata } from "@/lib/i18n/server";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { LegalSections } from "@/components/legal/legal-sections";
import { imprintSections } from "@/lib/legal/imprint";

export function generateMetadata() {
  return pageMetadata("Impressum · KitchenMum", "Anbieter- und Kontaktangaben für KitchenMum.");
}

export default function ImprintPage() {
  return (
    <LegalPageLayout
      title="Impressum"
      description="Anbieterkennzeichnung und Kontakt für KitchenMum."
    >
      <LegalSections sections={imprintSections} />
    </LegalPageLayout>
  );
}
