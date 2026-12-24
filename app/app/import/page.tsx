"use client";

import { useLanguage } from "@/components/language";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  ClipboardPaste,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { RecipeEditor } from "@/components/recipe-editor";
import { apiRequest, closedPilot, pilotAi } from "@/lib/api";
import { recipeDraftFromText } from "@/lib/services/text-recipe-import";
import { useAuth } from "@/lib/contexts/auth-context";
import { useRecipes } from "@/lib/contexts/recipe-context";
import { IMPORT_RULES, type ImportBalance } from "@/lib/billing";
import type { RecipeDraft } from "@/lib/types";

const exampleSource = "Cremige Zitronen-Orzo-Pfanne\n\n250 g Orzo\n1 Schalotte\n700 ml Gemüsebrühe\n1 Bio-Zitrone\n100 g Babyspinat\n60 g Parmesan\n\n1. Schalotte fein würfeln und in Olivenöl glasig dünsten.\n2. Orzo und Brühe zugeben und unter Rühren garen.\n3. Spinat und Parmesan unterheben und abschmecken.";

const linkOnly = /^https?:\/\/\S+$/i;

export default function ImportPage() {
  const { t, language } = useLanguage();
  const exampleText = t(exampleSource);
  const router = useRouter();
  const { user } = useAuth();
  const { addRecipe } = useRecipes();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const photoPreview = photo?.preview;
  const offerAi = !closedPilot || pilotAi;
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  // Discard an in-flight response if the target language changes.
  const [pending, setPending] = useState<AbortController | null>(null);
  const loading = pending !== null;
  const [balance, setBalance] = useState<ImportBalance | null>(null);
  useEffect(() => {
    if (!user || !offerAi || loading) return;
    let controller: AbortController;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      controller?.abort();
      clearTimeout(timer);
      controller = new AbortController();
      const { signal } = controller;
      void apiRequest<ImportBalance>(user, "v1/ai/credits", { signal })
        .then((value) => {
          if (signal.aborted) return;
          setBalance(value);
          const reset = Math.min(Date.parse(value.weeklyReset), Date.parse(value.periodEnd ?? value.weeklyReset));
          timer = setTimeout(refresh, Math.max(30000, reset - Date.now() + 1000));
        })
        .catch(() => { if (!signal.aborted) setBalance(null); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [user, offerAi, loading, draft]);
  useEffect(() => () => pending?.abort(), [language, pending]);
  useEffect(() => {
    if (photoPreview) return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);
  const isLink = linkOnly.test(text.trim());
  const canImportLink = offerAi && !loading && balance?.available !== 0;

  const generate = async (useAi: boolean, image?: File, input = text) => {
    if (loading) return;
    if (!user) {
      setError("Bitte melde dich zuerst an.");
      return;
    }
    if (!image && !input.trim()) {
      setError("Füge erst Rezepttext ein.");
      return;
    }
    if (!image && input.length > 20_000) {
      setError("Kürze deinen Rezepttext bitte auf höchstens 20.000 Zeichen.");
      return;
    }
    if (!image && !useAi && linkOnly.test(input.trim())) {
      setError("Ein Beitragslink benötigt den KI-Import.");
      return;
    }
    setError("");
    if (!useAi) {
      setPhoto(null);
      setDraft(recipeDraftFromText(input, undefined, t));
      return;
    }
    const controller = new AbortController();
    setPending(controller);
    try {
      const result = await apiRequest<RecipeDraft>(
        user,
        image ? `v1/ai/recipes/photo?language=${encodeURIComponent(language)}` : "v1/ai/recipes/extract",
        {
          method: "POST",
          signal: controller.signal,
          body: image ?? JSON.stringify({ text: input, language }),
          headers: image ? { "Content-Type": image.type } : undefined,
        },
      );
      if (!controller.signal.aborted) {
        if (!image) setPhoto(null);
        setDraft(result);
      }
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(
        reason instanceof Error ? reason.message : "Der Entwurf konnte gerade nicht erstellt werden. Bitte versuche es erneut.",
      );
    } finally {
      setPending(null);
    }
  };
  const paste = async () => {
    try {
      const content = await navigator.clipboard.readText();
      setText(content);
      const link = content.trim();
      if (canImportLink && link.length <= 2048 && linkOnly.test(link)) {
        void generate(true, undefined, link);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setText((current) => current || exampleText);
      setError(
        "Der Zugriff auf die Zwischenablage ist nicht möglich. Beispieltext wurde eingefügt – du kannst ihn überschreiben.",
      );
    }
  };
  const save = async (value: RecipeDraft) => {
    const recipe = await addRecipe(value);
    window.dispatchEvent(
      new CustomEvent("kitchenmum-toast", {
        detail: t("Dein Rezept wurde gespeichert."),
      }),
    );
    router.push(`/app/recipes/${recipe.id}`);
  };
  if (draft)
    return (
      <div className="page-content">
        <div className="page-heading">
          <div>
            <span className="eyebrow">{t("Schritt 2 von 2")}</span>
            <h1>{t("Prüfen & verfeinern")}</h1>
            <p>
              {t("Prüfe den Entwurf und ergänze fehlende Angaben, bevor du ihn speicherst.")}
            </p>
          </div>
          <button className="btn-quiet" onClick={() => {
            setPhoto(null);
            setDraft(null);
          }}>
            <ArrowLeft size={16} /> {t("Zurück zum Import")}
          </button>
        </div>
        {draft.warnings.length > 0 && (
          <ul className="alert-demo mb-3">
            {draft.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
          </ul>
        )}
        {photo && (
          <details className="mb-3">
            <summary>{photo.file.name}</summary>
            <Image
              unoptimized
              src={photo.preview}
              alt={photo.file.name}
              width={720}
              height={720}
              style={{ width: "auto", height: "auto", maxWidth: "100%" }}
            />
          </details>
        )}
        <RecipeEditor initial={draft} onSave={save} />
      </div>
    );
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Deine Inspiration kommt mit")}</span>
          <h1>{t("Rezept hinzufügen")}</h1>
          <p>
            {t("Speichere ein Rezept aus Instagram, TikTok oder deinem Kochbuch.")}
          </p>
        </div>
        <Link href="/app" className="btn-secondary">
          <ArrowLeft size={15} /> {t("Zur Übersicht")}
        </Link>
      </div>
      <div className="import-layout">
        <section className="panel">
          <div className="step-heading">
            <span>1</span>
            <div>
              <h2>{t(offerAi ? "Beitragslink einfügen" : "Text einfügen")}</h2>
              <p>
                {t(offerAi
                  ? "Füge einen öffentlichen Instagram- oder TikTok-Link ein. KitchenMum liest die Beitragsbeschreibung mit KI und erstellt direkt einen Rezeptentwurf."
                  : "Kopiere Caption, Zutaten oder Zubereitung direkt aus der App.")}
              </p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="reel-text">{t(offerAi ? "Instagram- oder TikTok-Link oder Rezepttext" : "Rezepttext")}</label>
            <textarea
              id="reel-text"
              className="import-textarea"
              maxLength={20_000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={(event) => {
                const content = event.clipboardData.getData("text").trim();
                if (!canImportLink || !linkOnly.test(content) || content.length > 2048) return;
                event.preventDefault();
                setText(content);
                void generate(true, undefined, content);
              }}
              placeholder={t(offerAi ? "Instagram- oder TikTok-Link oder Rezepttext" : "Rezepttext")}
              disabled={loading}
            />
          </div>
          <div className="import-actions">
            <button type="button" className="btn-secondary" disabled={loading} onClick={paste}>
              <ClipboardPaste size={16} />
              {copied ? t("Eingefügt") : t("Aus Zwischenablage")}
            </button>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          {offerAi && (
            <div className="import-balance" role="status">
              {balance && <>
                <strong>{t("KI-Importe übrig")} · {balance.remaining} / {balance.limit}</strong>
                <span>{t("Diese Woche verfügbar")} · {balance.available}</span>
                {balance.periodEnd && <small>{t("Bis")} {new Date(balance.periodEnd).toLocaleDateString(language)}</small>}
                {balance.available === 0 && <p>{t(balance.remaining === 0
                  ? "Deine KI-Importe sind aufgebraucht."
                  : "Wochenlimit erreicht. Ab Montag um 00:00 UTC kannst du wieder importieren.")}</p>}
              </>}
              <small>{t(IMPORT_RULES)} <Link href="/app/plan">{t("Abo & Vorteile")}</Link></small>
            </div>
          )}
          <button
            type="button"
            className="btn-primary btn-full mt-3"
            onClick={() => void generate(offerAi)}
            disabled={loading || (offerAi && balance?.available === 0)}
          >
            <Sparkles size={17} />
            {loading ? t("Rezept wird erkannt …") : !offerAi ? t("Rezeptentwurf erstellen") : t("Mit KI in Rezept verwandeln")}
          </button>
          {offerAi && !isLink && (
            <button type="button" className="btn-quiet btn-full" onClick={() => void generate(false)} disabled={loading}>
              {t("Entwurf ohne KI erstellen")}
            </button>
          )}
          <p className="form-hint text-center mt-3 mb-0">
            {offerAi
              ? t("Microsoft Azure AI Foundry verarbeitet den Rezepttext oder die öffentliche Beitragsbeschreibung. Prüfe Zutaten und Garzeiten. Ein erfolgreicher KI-Import verbraucht einen Import.")
              : t("Du kannst den Entwurf vor dem Speichern bearbeiten.")}
          </p>
          {offerAi && balance?.photoImportEnabled && (
            <fieldset className="field mt-4" disabled={loading || balance.available === 0}>
              <legend>{t("Rezept aus einem Foto erstellen")}</legend>
              <label htmlFor="recipe-photo">{t("Foto auswählen")}</label>
              <input
                id="recipe-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-describedby="recipe-photo-hint"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0] ?? null;
                  const sizeError = file && (file.size === 0 || file.size > 4 * 1024 * 1024);
                  const typeError = file && !["image/jpeg", "image/png", "image/webp"].includes(file.type);
                  if (sizeError || typeError) {
                    setPhoto(null);
                    event.currentTarget.value = "";
                    setError(sizeError ? "Das Foto muss zwischen 1 Byte und 4 MiB groß sein." : "Bitte wähle ein JPEG-, PNG- oder WebP-Bild");
                    return;
                  }
                  setError("");
                  setPhoto(file ? { file, preview: URL.createObjectURL(file) } : null);
                }}
              />
              <p className="form-hint" id="recipe-photo-hint">
                {t("JPEG, PNG oder WebP bis 4 MiB. Microsoft Azure AI Foundry prüft das Foto und erstellt den Entwurf. Lade nur Fotos ohne erkennbare Personen oder persönliche Angaben hoch.")}
              </p>
              <button type="button" className="btn-secondary" disabled={!photo} onClick={() => photo && void generate(true, photo.file)}>
                <Camera size={16} /> {t("Foto prüfen und importieren")}
              </button>
            </fieldset>
          )}
        </section>
        <aside className="import-aside">
          <div className="import-visual">
            <div className="phone-frame">
              <div className="phone-camera" />
              <div className="phone-photo">
                <Image
                  src="https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80"
                  alt={t("Schokoladenkuchen Rezept-Inspiration")}
                  fill
                  sizes="160px"
                />
              </div>
              <div className="phone-lines">
                <i />
                <i />
                <i />
              </div>
              <div className="phone-caption">
                <Camera size={15} /> {t("Rezepttext einfügen")}
              </div>
            </div>
            <span className="sparkle-float">
              <Sparkles size={24} />
            </span>
          </div>
          <div className="import-explainer">
            <h3>{t("Aus deinem Feed wird dein Rezept.")}</h3>
            <ul>
              <li>
                <Check size={15} /> {t("Zutaten aus dem Text übernehmen")}
              </li>
              <li>
                <Check size={15} /> {t("Schritte übersichtlich sortiert")}
              </li>
              <li>
                <Check size={15} /> {t("Alles vor dem Speichern editierbar")}
              </li>
            </ul>
          </div>
        </aside>
      </div>
      <div className="import-footer-link">
        <button className="btn-quiet" onClick={() => setText(exampleText)}>
          {t("Beispielrezept laden")} <ArrowLeft size={14} />
        </button>
      </div>
    </div>
  );
}
