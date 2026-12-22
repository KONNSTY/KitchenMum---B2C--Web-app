"use client";

import { LanguageSelect, useLanguage } from "@/components/language";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Camera,
  ChefHat,
  Check,
  Clock3,
  Heart,
  Sparkles,
} from "lucide-react";

export default function LandingPage() {
  const { t } = useLanguage();
  return (
    <main className="landing-page">
      <nav className="landing-nav">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <ChefHat size={21} />
          </span>
          <span>KitchenMum</span>
        </Link>
        <div className="landing-links">
          <Link href="/app">{t("App ansehen")}</Link>
          <Link href="/app/plan">{t("Plus Testabo")}</Link>
          <a href="#so-gehts">{t("So funktioniert’s")}</a>
          <a href="#lieblingsrezepte">{t("Deine Rezeptsammlung")}</a>
        </div>
        <div className="landing-actions">
          <LanguageSelect />
          <Link href="/login" className="btn-quiet">
            {t("Anmelden")}
          </Link>
          <Link href="/signup" className="btn-primary">
            {t("Kostenlos starten")} <ArrowRight size={16} />
          </Link>
        </div>
      </nav>
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="eyebrow">
            <Sparkles size={14} /> {t("Deine Rezepte. Endlich wiederfinden.")}
          </span>
          <h1>
            {t("Vom Insta-Scroll direkt in deine Küche.")}
          </h1>
          <p>
            {t("Speichere Rezepte aus Reels und Kochbüchern an einem schönen Ort. KitchenMum sortiert sie für dich und macht aus Inspiration deinen nächsten Lieblingsmoment.")}
          </p>
          <div className="landing-cta">
            <Link href="/app" className="btn-primary">
              {t("Demo ausprobieren")} <ArrowRight size={17} />
            </Link>
            <Link href="/signup" className="btn-secondary">
              {t("Kostenloses Konto")}
            </Link>
          </div>
          <div className="landing-proof">
            <span>
              <Check size={15} /> {t("Schnell gespeichert")}
            </span>
            <span>
              <Check size={15} /> {t("Immer übersichtlich")}
            </span>
            <span>
              <Check size={15} /> {t("Deine Sammlung")}
            </span>
          </div>
        </div>
        <div className="landing-image">
          <Image
            src="https://images.unsplash.com/photo-1556911220-bff31c812dba?w=1400&q=90"
            alt={t("Frisch gebackenes Brot und Zutaten auf einer warmen Küchenarbeitsfläche")}
            fill
            priority
            sizes="(max-width:800px) 100vw, 55vw"
          />
        </div>
        <div className="floating-note">
          <span className="floating-note-icon">
            <Camera size={18} />
          </span>
          <span>
            <strong>{t("Rezept erkannt")}</strong>
            <small>{t("Schoko-Kirsch-Kuchen · 4 Zutaten")}</small>
          </span>
          <Check size={18} color="#738b68" />
        </div>
      </section>
      <section className="landing-benefits" id="so-gehts">
        <div>
          <span className="eyebrow">{t("Einfach anfangen")}</span>
          <h2>
            {t("Dein Rezeptbuch wächst")}
            <br />
            {t("mit jeder Idee.")}
          </h2>
        </div>
        <div className="benefit-grid">
          <article>
            <span className="benefit-icon">
              <Camera />
            </span>
            <h3>{t("Einfach festhalten")}</h3>
            <p>
              {t("Füge den Rezepttext ein und prüfe Zutaten und Zubereitung, bevor du das Rezept speicherst.")}
            </p>
          </article>
          <article>
            <span className="benefit-icon">
              <Bookmark />
            </span>
            <h3>{t("Alles sortiert")}</h3>
            <p>
              {t("Brot, Kuchen, Onepot, vom Blech und Sonstiges. Finden statt endlos scrollen.")}
            </p>
          </article>
          <article>
            <span className="benefit-icon">
              <Heart />
            </span>
            <h3>{t("Mach es zu deinem")}</h3>
            <p>
              {t("Ergänze Zutaten, ändere Schritte und bewahre deine persönliche Lieblingsversion auf.")}
            </p>
          </article>
        </div>
      </section>
      <section className="landing-preview" id="lieblingsrezepte">
        <div className="preview-copy">
          <span className="eyebrow">{t("Dein digitaler Rezeptordner")}</span>
          <h2>
            {t("Mehr Zeit zum Kochen.")}
            <br />
            {t("Weniger Zeit zum Suchen.")}
          </h2>
          <p>
            {t("Eine ruhige, übersichtliche Sammlung mit Fotos, Zubereitung, Backzeit und Temperatur – damit du beim Kochen den Kopf frei hast.")}
          </p>
          <div className="preview-points">
            <span>
              <Clock3 size={17} /> {t("Zeiten und Temperaturen sofort im Blick")}
            </span>
            <span>
              <Heart size={17} /> {t("Lieblingsrezepte immer griffbereit")}
            </span>
            <span>
              <Sparkles size={17} /> {t("KI hilft beim Erfassen")}
            </span>
          </div>
          <Link href="/app" className="btn-primary">
            {t("KitchenMum ansehen")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="preview-window">
          <div className="preview-window-top">
            <span></span>
            <span></span>
            <span></span>
            <small>{t("Meine Küche / Übersicht")}</small>
          </div>
          <div className="preview-content">
            <small>{t("DEINE KÜCHE")}</small>
            <h3>{t("Was kochen wir heute?")}</h3>
            <div className="preview-cards">
              <div>
                <Image
                  src="https://images.unsplash.com/photo-1549931319-a545dcf3bc73?w=600&q=80"
                  alt={t("Sauerteigbrot")}
                  fill
                  sizes="30vw"
                />
                <strong>{t("Sauerteigbrot")}</strong>
              </div>
              <div>
                <Image
                  src="https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80"
                  alt={t("Schokoladenkuchen")}
                  fill
                  sizes="30vw"
                />
                <strong>{t("Schoko-Kirsch-Kuchen")}</strong>
              </div>
            </div>
            <div className="preview-chips">
              <span>{t("Brot")}</span>
              <span>{t("Kuchen")}</span>
              <span>{t("Onepot")}</span>
              <span>{t("Vom Blech")}</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
