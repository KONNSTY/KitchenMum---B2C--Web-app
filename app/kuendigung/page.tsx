import { ContractNotice } from "@/components/legal/contract-notice";
import { LegalPageLayout } from "@/components/legal/legal-page-layout";

export const metadata = { title: "Kündigung · KitchenMum" };

export default function CancellationPage() {
  return (
    <LegalPageLayout title="Kündigung" description="Hier kannst du die Beendigung deines KitchenMum-Abos erklären.">
      <ContractNotice />
    </LegalPageLayout>
  );
}
