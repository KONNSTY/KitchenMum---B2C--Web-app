"use client";

import { LanguageSelect, useLanguage } from "@/components/language";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  BookOpen,
  ChefHat,
  CircleHelp,
  CircleUserRound,
  CreditCard,
  Heart,
  Home,
  LogOut,
  Plus,
  Search,
  Settings,
  Sparkles,
  Utensils,
  Bell,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { closedPilot, closePilotSession } from "@/lib/api";
import { FREE_CREDIT_NOTICE, PLUS_CREDIT_NOTICE, PLUS_INTRO_PRICE, PLUS_RENEWAL_NOTICE } from "@/lib/billing";
import { useAuth } from "@/lib/contexts/auth-context";
import { useRecipes } from "@/lib/contexts/recipe-context";

const mainLinks = [
  { href: "/app", label: "Übersicht", icon: Home },
  { href: "/app/recipes", label: "Meine Rezepte", icon: BookOpen },
  { href: "/app/import", label: "Rezept hinzufügen", icon: Plus },
  { href: "/app/favorites", label: "Favoriten", icon: Heart },
];
const accountLinks = [
  { href: "/app/plan", label: "Abo & Vorteile", icon: CreditCard },
  { href: "/app/account", label: "Einstellungen", icon: Settings },
];

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const links = mobile
    ? [mainLinks[0], mainLinks[1], mainLinks[2], mainLinks[3]]
    : [...mainLinks, ...accountLinks];
  return (
    <>
      {links.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/app"
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
        return mobile ? (
          <Link key={href} href={href} className={active ? "active" : ""}>
            <Icon size={18} strokeWidth={1.8} />
            <span>
              {label === "Übersicht"
                ? t("Start")
                : label === "Rezept hinzufügen"
                  ? t("Import")
                  : label === "Meine Rezepte"
                    ? t("Rezepte")
                    : t("Merkliste")}
            </span>
          </Link>
        ) : (
          <Link
            key={href}
            href={href}
            className={`side-link ${active ? "active" : ""}`}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{t(label)}</span>
          </Link>
        );
      })}
    </>
  );
}

export function AppShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const { ready: recipesReady, loadFailed, retryLoad } = useRecipes();
  const recipeView = pathname === "/app" || pathname === "/app/favorites"
    || pathname === "/app/recipes" || pathname.startsWith("/app/recipes/");
  useEffect(() => {
    if (closedPilot && !loading && (!user || !user.emailVerified)) router.replace("/login");
  }, [loading, user, router]);
  const crumb = pathname.includes("/recipes/")
    ? t("Rezept")
    : pathname.includes("import")
      ? t("Rezept hinzufügen")
      : pathname.includes("favorites")
        ? t("Favoriten")
        : pathname.includes("plan")
          ? t("Abo & Vorteile")
          : pathname.includes("account")
            ? t("Einstellungen")
            : pathname.includes("recipes")
              ? t("Meine Rezepte")
              : t("Deine Küche");
  if (loading || (closedPilot && (!user || !user.emailVerified))) {
    return <main className="auth-page"><p role="status">{t("Dein Konto wird geladen …")}</p></main>;
  }
  if (!user || !user.emailVerified) {
    const authLink = `/login?next=${encodeURIComponent(pathname)}`;
    const plan = pathname === "/app/plan";
    const features = [
      { ...mainLinks[1], description: "Sammle deine Rezepte und finde sie über die Suche und Kategorien wieder." },
      { ...mainLinks[2], description: "Füge Rezepte von Hand hinzu oder erstelle aus einem Rezepttext einen Entwurf." },
      { ...mainLinks[3], description: "Markiere Lieblingsrezepte und öffne sie direkt aus deiner Merkliste." },
      { ...accountLinks[0], description: "Speichere mehr als 30 Rezepte und nutze den KI-Import mit KitchenMum Plus." },
    ];
    return (
      <main className="app-main app-preview">
        <header className="topbar">
          <Link href="/" className="brand"><ChefHat size={21} /> KitchenMum</Link>
          <div className="top-actions">
            <LanguageSelect />
            <Link className="btn-quiet" href={authLink}>{t("Anmelden")}</Link>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading"><div>
            <h1>{crumb}</h1>
            <p>{t("Entdecke die Funktionen von KitchenMum. Für deine eigenen Rezepte brauchst du ein Konto.")}</p>
          </div></div>
          {plan && (
            <article className="plan-card featured">
              <h2>{t("KitchenMum Plus Testabo")}</h2>
              <p className="plan-price">{PLUS_INTRO_PRICE} <small>{t("für die ersten 14 Tage")}</small></p>
              <p>{t(PLUS_RENEWAL_NOTICE)}</p>
              <p>{t(FREE_CREDIT_NOTICE)} {t(PLUS_CREDIT_NOTICE)}</p>
              <Link href="/kuendigung">{t("Verträge hier kündigen")}</Link>
            </article>
          )}
          <div className="plan-grid">
            {features.map(({ href, label, icon: Icon, description }) => (
              <article key={href} className="plan-card">
                <Icon size={22} aria-hidden="true" />
                <h2>{t(label)}</h2>
                <p>{t(description)}</p>
                <Link className="btn-secondary" href={pathname === href ? authLink : href}>
                  {t(pathname === href ? "Anmelden" : "Ansehen")}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </main>
    );
  }
  const displayName = user.displayName || user.email?.split("@")[0] || t("Konto");
  const initials = displayName.slice(0, 1).toUpperCase();
  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Link href="/app" className="brand">
          <span className="brand-mark">
            <ChefHat size={21} />
          </span>
          <span>KitchenMum</span>
        </Link>
        <div className="side-label">{t("Deine Küche")}</div>
        <nav className="side-nav">
          <NavLinks />
        </nav>
        <div className="side-bottom">
          <div className="side-label">{t("Dein Konto")}</div>
          <nav className="side-nav">
            {accountLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`side-link ${pathname.startsWith(href) ? "active" : ""}`}
              >
                <Icon size={18} />
                <span>{t(label)}</span>
              </Link>
            ))}
          </nav>
          {!closedPilot && <div className="upgrade-card">
            <strong>
              <Sparkles size={15} /> {t("Mehr Genuss, mehr Platz")}
            </strong>
            <p>
              {t("Speichere unbegrenzt viele Rezepte und nutze alle KI-Funktionen.")}
            </p>
            <Link className="btn-primary btn-full" href="/app/plan">
              {t("Premium entdecken")}
            </Link>
          </div>}
          <div className="sidebar-user">
            <span className="avatar">{initials}</span>
            <span>
              <strong>{displayName}</strong>
              <small>{t("Mein Konto")}</small>
            </span>
            <button
              className="icon-button ms-auto"
              aria-label={t("Abmelden")}
              onClick={() => void closePilotSession(user).finally(() => signOut(auth).then(() => router.push("/"))).catch(() => {})}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <main className="app-main">
        <header className="topbar">
          <div className="mobile-header">
            <Link href="/app" className="brand">
              <span className="brand-mark">
                <ChefHat size={18} />
              </span>
              <span>KitchenMum</span>
            </Link>
          </div>
          <div className="breadcrumb">
            {t("Meine Küche")} <span aria-hidden="true">/</span>{" "}
            <strong>{crumb}</strong>
          </div>
          <div className="top-actions">
          <LanguageSelect />
            <Link href="/hilfe" className="icon-button" aria-label={t("Hilfezentrum")}>
              <CircleHelp size={17} />
            </Link>
            <Link
              href="/app/recipes"
              className="icon-button"
              aria-label={t("Rezepte suchen")}
            >
              <Search size={17} />
            </Link>
            <button
              className="icon-button"
              aria-label={t("Benachrichtigungen")}
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("kitchenmum-toast", {
                    detail: t("Du bist auf dem neuesten Stand."),
                  }),
                )
              }
            >
              <Bell size={17} />
            </button>
            <Link
              href="/app/account"
              className="avatar"
              aria-label={t("Zum Profil")}
            >
              {initials}
            </Link>
          </div>
        </header>
        {recipeView && loadFailed ? (
          <div className="page-content">
            <p role="alert">{t("Deine Rezepte konnten nicht geladen werden.")}</p>
            <button type="button" className="btn-secondary" onClick={retryLoad}>{t("Erneut versuchen")}</button>
          </div>
        ) : recipeView && !recipesReady ? (
          <div className="page-content"><p role="status">{t("Deine Rezepte werden geladen …")}</p></div>
        ) : children}
      </main>
      <nav className="mobile-nav">
        <NavLinks mobile />
      </nav>
    </div>
  );
}
