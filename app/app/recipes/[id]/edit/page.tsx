"use client";

import { useLanguage } from "@/components/language";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RecipeEditor } from "@/components/recipe-editor";
import { useRecipes } from "@/lib/contexts/recipe-context";
import type { RecipeDraft } from "@/lib/types";

export default function EditRecipePage() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recipes, updateRecipe } = useRecipes();
  const recipe = recipes.find((item) => item.id === id);
  if (!recipe)
    return (
      <div className="page-content">
        <div className="empty-state">
          <h3>{t("Rezept nicht gefunden")}</h3>
          <Link href="/app/recipes" className="btn-primary">
            {t("Zur Rezeptsammlung")}
          </Link>
        </div>
      </div>
    );
  const initial: RecipeDraft = {
    title: recipe.title,
    description: recipe.description,
    category: recipe.category,
    image: recipe.image,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    temperature: recipe.temperature,
    servings: recipe.servings,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    sourceUrl: recipe.sourceUrl,
    warnings: [],
  };
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Dein Rezept, deine Version")}</span>
          <h1>{t("Rezept bearbeiten")}</h1>
          <p>{t("Änderungen sind sofort in deiner Sammlung gespeichert.")}</p>
        </div>
        <Link href={`/app/recipes/${id}`} className="btn-secondary">
          <ArrowLeft size={15} /> {t("Zurück zum Rezept")}
        </Link>
      </div>
      <RecipeEditor
        initial={initial}
        saveLabel={t("Änderungen speichern")}
        onSave={async (draft) => {
          await updateRecipe({ ...recipe, ...draft });
          router.push(`/app/recipes/${id}`);
          window.dispatchEvent(
            new CustomEvent("kitchenmum-toast", {
              detail: t("Änderungen gespeichert."),
            }),
          );
        }}
      />
    </div>
  );
}
