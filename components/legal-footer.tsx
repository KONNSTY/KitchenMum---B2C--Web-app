"use client";

import { useLanguage } from "@/components/language";
import Link from "next/link";
import { ChefHat } from "lucide-react";
import { CookieSettingsButton } from "@/components/cookie-consent-provider";

import { legalLinks } from "@/lib/legal/navigation";

const footerLinks = [
  { href: "/app/plan", label: "Preise" },
  { href: "/app/account", label: "Konto" },
  { href: "/hilfe", label: "Hilfezentrum" },
  ...legalLinks,
];

export function LegalFooter() {
  const { t } = useLanguage();
  return (
    <footer className="site-legal-footer">
      <div className="site-legal-footer-main">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <ChefHat size={17} />
          </span>
          <span>KitchenMum</span>
        </Link>
        <p>
          {t("Ein digitales Rezeptbuch von")} <a href="https://reglerproductions.com/">Polymath Productions</a>
        </p>
        <nav aria-label={t("Rechtliche Informationen")}>
          {footerLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              {t(link.label)}
            </Link>
          ))}
          <CookieSettingsButton className="footer-cookie-link">
            {t("Cookie-Einstellungen")}
          </CookieSettingsButton>
        </nav>
      </div>
      <p className="site-legal-footer-owner">
        {t("Betrieben von Paul Konstantin Regler ·")}
        <a href="mailto:info@reglerproductions.com"> info@reglerproductions.com</a>
      </p>
    </footer>
  );
}
