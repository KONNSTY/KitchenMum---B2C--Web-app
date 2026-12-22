import { ContractNotice } from "@/components/legal/contract-notice";
import { pageMetadata } from "@/lib/i18n/server";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";
import { LegalSections } from "@/components/legal/legal-sections";
import { withdrawalSections } from "@/lib/legal/terms";

export function generateMetadata() {
  return pageMetadata("Widerruf · KitchenMum", "Vorbereiteter Entwurf der Widerrufsbelehrung und des Muster-Widerrufsformulars.");
}

export default function WithdrawalPage() {
  return (
    <LegalPageLayout
      title="Widerruf"
      description="Hier kannst du deinen Widerruf erklären und die Widerrufsbelehrung lesen."
    >
      <ContractNotice withdrawal />
      <LegalSections sections={withdrawalSections} />
    </LegalPageLayout>
  );
}
