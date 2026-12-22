import type { RecipeDraft } from "@/lib/types";

export function recipeDraftFromText(text: string, fileName?: string, t = (value: string) => value): RecipeDraft {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const title =
    lines[0]?.replace(/^#\s*/, "") ||
    fileName?.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ") ||
    t("Neues Lieblingsrezept");
  const stepPrefix = /^\d+(?:[.)]\s+|[、。）]\s*)/;
  const firstNumberedStep = lines.findIndex((line) => stepPrefix.test(line));
  const beforeSteps =
    firstNumberedStep >= 0 ? lines.slice(0, firstNumberedStep) : lines;
  const ingredientLines = beforeSteps
    .slice(1)
    .filter((line) => /^(\d|[-•])|\d+\s*(?:g|ml|克|個|杯|勺|毫升)/i.test(line))
    .slice(0, 12);
  const stepLines = lines
    .filter((line) =>
      stepPrefix.test(line) || /^(Zuerst|Dann|Anschließend|Danach|Zum Schluss|Pertama|Kemudian|Lalu|まず|次に|首先|然后|Ensuite|Enfin|Primero|Luego|Después)/i.test(line),
    )
    .slice(0, 6);
  const searchableText = `${title} ${text}`.toLocaleLowerCase("de");
  const category = /brot|sauerteig|\b(roti|pain|pan)\b|パン生地|面包/.test(searchableText)
    ? "Brot"
    : /kuchen|torte|muffin|kue|ケーキ|蛋糕|gâteau|pastel/.test(searchableText)
      ? "Kuchen"
      : /one.?pot|pfanne|topf|satu panci|ひと鍋|一锅|tout-en-un|en una olla/.test(searchableText)
        ? "Onepot"
        : /blech|ofengemüse|loyang|天板|烤盘|sur plaque|en bandeja/.test(searchableText)
          ? "Vom Blech"
          : "Sonstige";
  const image =
    "https://images.unsplash.com/photo-1547592180-85f173990554?w=1000&q=85";
  return {
    title,
    description:
      t("Aus deinem Rezepttext erstellt. Bitte prüfe die Angaben vor dem Speichern."),
    category,
    image,
    prepMinutes: null,
    cookMinutes: null,
    temperature: null,
    servings: null,
    ingredients: ingredientLines.length
      ? ingredientLines.map((item) => item.replace(/^[-•]\s*/, ""))
      : [t("Zutat ergänzen")],
    steps: stepLines.length
      ? stepLines.map((item) => item.replace(stepPrefix, ""))
      : [t("Zubereitungsschritt ergänzen")],
    sourceUrl: "",
    warnings: [t("Prüfe Zutaten und Schritte. Ergänze fehlende Zeiten und Temperaturen vor dem Speichern.")],
  };
}
