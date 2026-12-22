import { LanguageProvider } from "@/components/language";
import { pageMetadata, requestLanguage } from "@/lib/i18n/server";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import "./legal-pages.css";
import "./cookie-consent.css";
import { FigmaCaptureScript } from "@/components/figma-capture";
import { CookieConsentProvider } from "@/components/cookie-consent-provider";
import { LegalFooter } from "@/components/legal-footer";
import { AuthProvider } from "@/lib/contexts/auth-context";

export function generateMetadata() {
  return pageMetadata("KitchenMum — Deine Rezeptsammlung", "Alle deine Lieblingsrezepte aus Instagram an einem schönen Ort.");
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const language = await requestLanguage();
  return (
    <html lang={language} data-scroll-behavior="smooth">
      <body>
        <FigmaCaptureScript />
        <LanguageProvider initial={language}>
          <AuthProvider>
            <CookieConsentProvider>
              {children}
              <LegalFooter />
            </CookieConsentProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
