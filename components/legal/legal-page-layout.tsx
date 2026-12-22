"use client";

import { LanguageSelect, useLanguage } from "@/components/language";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ChefHat, ShieldCheck } from "lucide-react";
import { CookieSettingsButton } from "@/components/cookie-consent-provider";

import { legalLinks } from "@/lib/legal/navigation";

export function LegalPageLayout({
  title,
  eyebrow = "KitchenMum · Rechtliches",
  description,
  children,
}: Readonly<{
  title: string;
  eyebrow?: string;
  description: string;
  children: ReactNode;
}>) {
  const { t } = useLanguage();
  return (
    <main className="legal-page">
      <div className="legal-topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <ChefHat size={20} />
          </span>
          <span>KitchenMum</span>
        </Link>
        <LanguageSelect />
        <Link href="/app" className="btn-quiet legal-back-link">
          <ArrowLeft size={15} /> {t("Zur App")}
        </Link>
      </div>
      <div className="legal-container">
        <header className="legal-heading">
          <span className="eyebrow">{t(eyebrow)}</span>
          <h1>{t(title)}</h1>
          <p>{t(description)}</p>
          <div className="legal-meta-row">
            <span>{t("Stand: 22. Dezember 2026")}</span>
            <span className="legal-draft-pill">
              <ShieldCheck size={14} /> {t("Produktvorschau")}
            </span>
          </div>
        </header>
        <div className="legal-notice">
          <strong>{t("Hinweis zum aktuellen Prototyp")}</strong>
          <p>
            {t("Im Testbetrieb verarbeitet KitchenMum Kontodaten und speichert Rezepte. Wenn du den verfügbaren KI-Import nutzt, wird dein Rezepttext an Microsoft Azure AI Foundry übermittelt. Ein kostenpflichtiges Abo kannst du derzeit nicht abschließen.")}
          </p>
        </div>
        <div className="legal-content-grid">
          <article className="legal-document">{children}</article>
          <aside className="legal-aside">
            <div className="legal-aside-card">
              <span className="eyebrow">Polymath Productions</span>
              <h2>{t("Ein Rezeptbuch mit klarer Verantwortung.")}</h2>
              <p>
                {t("Anbieter von KitchenMum ist Paul Konstantin Regler.")}
              </p>
              <a href="mailto:info@reglerproductions.com">
                info@reglerproductions.com
              </a>
            </div>
            <nav className="legal-aside-nav" aria-label={t("Rechtliche Seiten")}>
              <span>{t("Rechtliches")}</span>
              {legalLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  {t(link.label)}
                </Link>
              ))}
              <CookieSettingsButton className="legal-settings-link">
                {t("Cookie-Einstellungen")}
              </CookieSettingsButton>
            </nav>
          </aside>
        </div>
      </div>
    </main>
  );
}
