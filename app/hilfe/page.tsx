import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChefHat } from "lucide-react";
import { helpArticles } from "@/lib/support/articles";
import { HelpCenter } from "./help-center";
import styles from "./help.module.css";

export const metadata: Metadata = {
  title: "Hilfezentrum | KitchenMum",
  description: "Hilfe zu Anmeldung, KitchenMum Plus, Zahlungen und deiner Rezeptsammlung.",
};

export default function HelpPage() {
  return (
    <main className={styles.page} lang="de">
      <div className={styles.container}>
        <header className={styles.heading}>
          <Link href="/" className="brand"><ChefHat size={22} aria-hidden="true" /> KitchenMum</Link>
          <Link href="/app" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Zur App</Link>
        </header>
        <h1>Hilfezentrum</h1>
        <p className={styles.lead}>Hilfe zu Konto, Abo, Zahlungen und deiner Rezeptsammlung.</p>
        <HelpCenter articles={helpArticles} />
        <section id="kontakt" className={styles.contact}>
          <h2>Support kontaktieren</h2>
          <p>Bei Fragen zu deinem eigenen Konto, einer Abbuchung oder einem Fehler hilft dir unser Team per E-Mail.</p>
          <a className="btn-secondary" href="mailto:info@reglerproductions.com?subject=KitchenMum%20Support">E-Mail an den Support</a>
        </section>
      </div>
    </main>
  );
}
