"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MessageCircle, Search } from "lucide-react";
import type { HelpArticle } from "@/lib/support/articles";
import styles from "./help.module.css";

type Answer = { message: string; articles: Pick<HelpArticle, "id" | "title" | "answer">[] };

export function HelpCenter({ articles }: { articles: HelpArticle[] }) {
  const [search, setSearch] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer>();
  const [busy, setBusy] = useState(false);
  const categories = [...new Set(articles.map((article) => article.category))];
  const terms = search.trim().toLocaleLowerCase("de").split(/\s+/u);
  const visible = articles.filter(({ title, answer, keywords, category }) => {
    const searchable = [title, answer, category, ...keywords].join(" ").toLocaleLowerCase("de");
    return terms.every((term) => searchable.includes(term));
  });

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    setAnswer(undefined);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error();
      setAnswer(await response.json());
      setQuestion("");
    } catch {
      setAnswer({ message: "Der Chat ist gerade nicht erreichbar. Nutze die Artikelsuche oder kontaktiere den Support.", articles: [] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.columns}>
      <section className={styles.articles} aria-labelledby="help-articles">
        <h2 id="help-articles">Hilfeartikel</h2>
        <label htmlFor="help-search">Artikel suchen</label>
        <div className={styles.search}>
          <Search size={19} aria-hidden="true" />
          <input id="help-search" type="search" value={search} placeholder="z. B. Passwort oder Rechnung" onChange={(event) => setSearch(event.target.value)} />
        </div>
        <p role="status" className={styles.resultCount}>{search.trim() ? `${visible.length} passende Artikel` : ""}</p>
        {categories.map((category) => {
          const matches = visible.filter((article) => article.category === category);
          if (!matches.length) return null;
          return (
            <section key={category} className={styles.category}>
              <h3>{category}</h3>
              {matches.map(({ id, title, answer, href }) => (
                <details key={id} className={styles.article}>
                  <summary id={id}>{title}</summary>
                  <p>{answer}</p>
                  <Link href={href}>Zur passenden Seite</Link>
                </details>
              ))}
            </section>
          );
        })}
        {!visible.length && <p>Versuche einen kürzeren Suchbegriff oder frag den Support-Chat.</p>}
      </section>

      <section className={styles.chat} aria-labelledby="support-chat">
        <h2 id="support-chat"><MessageCircle size={22} aria-hidden="true" /> Support-Chat</h2>
        <p>Stell eine allgemeine Frage zu KitchenMum.</p>
        <form onSubmit={ask}>
          <label htmlFor="support-question">Deine Frage</label>
          <textarea id="support-question" required maxLength={500} rows={3} value={question}
            placeholder="Wie kann ich mein Abo kündigen?" aria-describedby="chat-privacy"
            onChange={(event) => setQuestion(event.target.value)} />
          <p id="chat-privacy" className={styles.note}>Lass persönliche Angaben, Passwörter und Codes weg. Wenn OpenRouter aktiv ist, erhält der Dienst nur vordefinierte Themenbegriffe und öffentliche Hilfeartikel.</p>
          <button type="submit" className="btn-primary" disabled={busy || !question.trim()}>
            {busy ? "Suche läuft …" : "Frage senden"}
          </button>
        </form>
        <div aria-live="polite" aria-busy={busy} className={styles.reply}>
          {answer?.message && <p>{answer.message}</p>}
          {answer?.articles.map((article) => (
            <div key={article.id} className={styles.answer}>
              <h3>{article.title}</h3>
              <p>{article.answer}</p>
              <a href={`#${article.id}`} onClick={(event) => {
                event.preventDefault();
                setSearch("");
                requestAnimationFrame(() => {
                  const summary = document.getElementById(article.id);
                  if (!summary) return;
                  const details = summary.closest("details");
                  if (details) details.open = true;
                  summary.scrollIntoView({ block: "center" });
                  summary.focus({ preventScroll: true });
                });
              }}>Quelle im Hilfezentrum öffnen</a>
            </div>
          ))}
        </div>
        <a href="#kontakt">Zum persönlichen Support</a>
      </section>
    </div>
  );
}
