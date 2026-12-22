"use client";

import { useLanguage } from "@/components/language";
import { Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { RecipeGrid } from "@/components/ui";
import { useRecipes } from "@/lib/contexts/recipe-context";
import { RECIPE_CATEGORIES, type RecipeCategory } from "@/lib/types";

export default function RecipesPage() {
  const { t, language } = useLanguage();
  const { recipes } = useRecipes();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<RecipeCategory | "Alle">("Alle");
  const filtered = useMemo(
    () =>
      recipes.filter(
        (item) =>
          (category === "Alle" || item.category === category) &&
          `${item.title} ${item.description} ${item.ingredients.join(" ")}`
            .toLocaleLowerCase(language)
            .includes(query.toLocaleLowerCase(language)),
      ),
    [recipes, query, category, language],
  );
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Alles an einem Ort")}</span>
          <h1>{t("Meine Rezepte")}</h1>
          <p>{t("Finde genau das, worauf du heute Lust hast.")}</p>
        </div>
      </div>
      <div className="content-toolbar">
        <label className="search-box">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Rezepte oder Zutaten suchen…")}
            aria-label={t("Rezepte suchen")}
          />
        </label>
        <span className="result-count">
          <SlidersHorizontal size={15} /> {filtered.length}{" "}
          {filtered.length === 1 ? t("Rezept") : t("Rezepte")}
        </span>
      </div>
      <div className="filters">
        <button
          className={`filter-chip ${category === "Alle" ? "active" : ""}`}
          onClick={() => setCategory("Alle")}
        >
          {t("Alle")}
        </button>
        {RECIPE_CATEGORIES.map((item) => (
          <button
            key={item}
            className={`filter-chip ${category === item ? "active" : ""}`}
            onClick={() => setCategory(item)}
          >
            {t(item)}
          </button>
        ))}
      </div>
      <RecipeGrid
        recipes={filtered}
        emptyTitle={t("Nichts gefunden")}
        emptyText={t("Ändere deine Suche oder wähle eine andere Kategorie.")}
      />
    </div>
  );
}
