"use client";

import { useLanguage } from "@/components/language";
import Link from "next/link";
import { Heart } from "lucide-react";
import { RecipeGrid } from "@/components/ui";
import { useRecipes } from "@/lib/contexts/recipe-context";

export default function FavoritesPage() {
  const { t } = useLanguage();
  const { recipes } = useRecipes();
  const favorites = recipes.filter((recipe) => recipe.favorite);
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Deine persönlichen Highlights")}</span>
          <h1>{t("Merkliste")}</h1>
          <p>{t("Rezepte, die du immer wieder kochen möchtest.")}</p>
        </div>
        <Link href="/app/recipes" className="btn-secondary">
          <Heart size={16} /> {t("Rezepte entdecken")}
        </Link>
      </div>
      <RecipeGrid
        recipes={favorites}
        emptyTitle={t("Deine Merkliste wartet")}
        emptyText={t("Tippe auf das Herz eines Rezepts, um es hier zu speichern.")}
      />
    </div>
  );
}
