import { helpArticles } from "@/lib/support/articles";

export function normalizeSupportText(text: string) {
  return text.normalize("NFKC").toLocaleLowerCase("de").replace(/[\p{Cc}]/gu, " ").replace(/\p{Cf}/gu, "");
}

export function retrieveSupportArticles(question: string) {
  const text = normalizeSupportText(question);
  const words = new Set(text.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) ?? []);
  const matches = helpArticles
    .map((article) => {
      const topics = article.keywords.filter((keyword) => words.has(keyword));
      const precise = topics.filter((topic) => !["abo", "konto", "account", "code", "löschen", "rezept", "rezepte", "funktioniert", "problem"].includes(topic));
      const deletion = article.id === "loeschen" && /\b(?:konto|account|daten)\b.{0,24}\b(?:löschen|entfernen)\b/u.test(text);
      return { article, topics, score: topics.length + precise.length * 2 + (deletion ? 8 : 0) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  const minimumScore = (matches[0]?.score ?? 0) / 2;
  return matches.filter(({ score }) => score >= minimumScore).slice(0, 4);
}
