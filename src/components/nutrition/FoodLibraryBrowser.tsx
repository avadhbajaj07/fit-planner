"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { MealPhoto } from "./MealPhoto";
import React, { useEffect, useState, useMemo } from "react";
import { FocusCredit } from "./FocusCredit";
import { Search, Clock, Info, UtensilsCrossed } from "lucide-react";
import { MEAL_DATABASE } from "@/lib/nutrition/database";
import { DietType, AllergenType, MealRecipe, LibraryRecipe } from "@/lib/nutrition/types";

interface FoodLibraryBrowserProps {
  translateRecipe: (text: string) => string;
  onSelectRecipe: (meal: LibraryRecipe) => void;
}

export const FoodLibraryBrowser: React.FC<FoodLibraryBrowserProps> = ({ onSelectRecipe, translateRecipe }) => {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | MealRecipe["category"]>("all");
  const [dietFilter, setDietFilter] = useState<"all" | DietType>("all");
  const [excludeAllergen, setExcludeAllergen] = useState<AllergenType | "none">("none");

  const [focusRecipes, setFocusRecipes] = useState<LibraryRecipe[]>([]);
  const [importStatus, setImportStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  const [cuisine, setCuisine] = useState("");
  const [source, setSource] = useState<"all" | "focus" | "local">("all");
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/focus-recipes-v1.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Recipe catalog unavailable");
        const data = await response.json() as { recipes: LibraryRecipe[] };
        setFocusRecipes(data.recipes);
        setImportStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setImportStatus("error"); });
    return () => controller.abort();
  }, [retry]);

  const allMeals = useMemo<LibraryRecipe[]>(() => [
    ...MEAL_DATABASE.slice(0, 6), ...focusRecipes, ...MEAL_DATABASE.slice(6),
  ], [focusRecipes]);
  const cuisines = useMemo(
    () => [...new Set(focusRecipes.flatMap((meal) => meal.focus ? [meal.focus.cuisine] : []))].sort(),
    [focusRecipes]
  );

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allMeals.filter((m) => {
      if (source !== "all" && (source === "focus") !== Boolean(m.focus)) return false;
      if (cuisine && m.focus?.cuisine !== cuisine) return false;
      if (category !== "all" && !(m.focus?.categories ?? [m.category]).includes(category)) return false;
      if (dietFilter === "non_vegetarian") {
        if (m.dietaryTags.includes("vegetarian") || m.dietaryTags.includes("vegan")) return false;
        if (!m.dietaryTags.includes("non_vegetarian") && !m.dietaryTags.includes("pescatarian")) return false;
      } else if (dietFilter !== "all" && !m.dietaryTags.includes(dietFilter)) {
        return false;
      }
      if (excludeAllergen !== "none" && (m.focus || m.allergens.includes(excludeAllergen))) return false;
      if (q) {
        const fields = [m.name, m.description, ...m.ingredients.map(({ name }) => name)];
        const text = [...fields, ...fields.map(translateRecipe)].join(" ").toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [allMeals, search, category, dietFilter, excludeAllergen, cuisine, source, translateRecipe]);

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-sr-panel border border-sr-line flex items-start gap-2.5 text-xs text-sr-muted">
        <Info size={16} className="text-sr-accent shrink-0 mt-0.5" />
        <span>
          <strong className="text-sr-ink">{t("General Recipe & Food Library:")}</strong> {" " + t("Browse estimated nutrition per serving and check the ingredient and allergen details. Browsing general foods here is distinct from professionally approved clinical nutrition plans.") + " "}
        </span>
      </div>

      {/* Search & Filter Controls */}
      <div className="ios-glass-card rounded-3xl p-4 border border-sr-line space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sr-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setLimit(24); }}
            aria-label={t("Search recipes")}
            placeholder={t("Search recipes or ingredients…")}
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink focus:border-sr-accent focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value as typeof category); setLimit(24); }}
            aria-label={t("Meal type")}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="all">{t("All Categories")}</option>
            <option value="breakfast">{t("Breakfast")}</option>
            <option value="lunch">{t("Lunch")}</option>
            <option value="dinner">{t("Dinner")}</option>
            <option value="snack">{t("Snack")}</option>
          </select>

          <select
            value={dietFilter}
            onChange={(e) => { setDietFilter(e.target.value as typeof dietFilter); setLimit(24); }}
            aria-label={t("Diet")}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="all">{t("All Diets")}</option>
            <option value="flexible">{t("Flexible")}</option>
            <option value="vegetarian">{t("Vegetarian")}</option>
            <option value="non_vegetarian">{t("Non-vegetarian")}</option>
            <option value="vegan">{t("Vegan")}</option>
            <option value="pescatarian">{t("Pescatarian")}</option>
          </select>

          <select
            value={excludeAllergen}
            onChange={(e) => { setExcludeAllergen(e.target.value as AllergenType); setLimit(24); }}
            aria-label={t("Allergen exclusion")}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="none">{t("No Extra Allergen Exclusion")}</option>
            <option value="dairy">{t("Dairy-Free Only")}</option>
            <option value="gluten">{t("Gluten-Free Only")}</option>
            <option value="nuts">{t("Nut-Free Only")}</option>
            <option value="eggs">{t("Egg-Free Only")}</option>
            <option value="soy">{t("Soy-Free Only")}</option>
            <option value="fish">{t("Fish-Free Only")}</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <select aria-label={t("Cuisine")} value={cuisine} onChange={(e) => { setCuisine(e.target.value); setLimit(24); }} className="min-h-10 min-w-0 rounded-xl border border-sr-line bg-sr-canvas px-3 text-sr-ink">
            <option value="">{t("All cuisines")}</option>
            {cuisines.map((name) => <option key={name} value={name}>{name.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase())}</option>)}
          </select>
          <select aria-label={t("Recipe source")} value={source} onChange={(e) => { setSource(e.target.value as typeof source); setLimit(24); if (e.target.value === "local") setCuisine(""); }} className="min-h-10 min-w-0 rounded-xl border border-sr-line bg-sr-canvas px-3 text-sr-ink">
            <option value="all">{t("All sources")}</option>
            <option value="local">{t("Shape Radar")}</option>
            <option value="focus">{t("Focus Recipes")}</option>
          </select>
        </div>
        {excludeAllergen !== "none" && <p className="text-xs text-sr-muted">{t("Focus recipes are hidden while an allergen exclusion is selected because their allergen data is unreviewed.")}</p>}
      </div>

      {importStatus === "loading" && <p role="status" className="text-xs text-sr-muted">{t("Loading Focus recipes…")}</p>}
      {importStatus === "error" && (
        <p role="status" className="text-xs text-sr-muted">
          {t("Focus recipes couldn’t load.")}{" "}
          <button type="button" className="text-sr-accent underline" onClick={() => { setImportStatus("loading"); setRetry(retry + 1); }}>{t("Try again")}</button>
        </p>
      )}
      {importStatus === "ready" && <FocusCredit />}

      <div className="text-xs font-mono text-sr-muted px-1">
        {t("Showing") + " "} {Math.min(limit, filteredMeals.length)} {" " + t("of") + " "} {filteredMeals.length} {" " + t("matches ·") + " "} {allMeals.length} {" " + t("recipes in the library") + " "}
      </div>

      {filteredMeals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMeals.slice(0, limit).map((meal) => (
            <button
              key={meal.id}
              type="button"
              onClick={() => onSelectRecipe(meal)}
              className="text-left ios-glass-card rounded-3xl p-4 border border-sr-line hover:border-sr-accent/70 transition-all space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="uppercase px-2 py-0.5 rounded-full bg-sr-accent/15 text-sr-accent">
                    {t(meal.category)}
                  </span>
                  <span className="text-sr-muted flex items-center gap-1">
                    <Clock size={11} /> {meal.prepTimeMinutes + (meal.focus?.cookMinutes ?? 0)} {" " + t("min") + " "}
                  </span>
                </div>
                <div className="flex items-center gap-2"><MealPhoto recipeId={meal.id} focusImage={meal.focus?.image} /><h4 className="text-sm font-bold text-sr-ink">{translateRecipe(meal.name)}</h4></div>
                <p className="text-xs text-sr-muted line-clamp-2">{translateRecipe(meal.description)}</p>
                <span className="inline-block text-xs font-bold text-sr-accent">{t("Ingredients & cooking steps →")}</span>
              </div>

              <div className="space-y-2 pt-2 border-t border-sr-line/40 w-full">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-sr-ink font-bold">{meal.calories} {" " + t("kcal / serving")}</span>
                  <span className="text-sr-accent">
                    {meal.proteinG}g P · {meal.carbsG}g C · {meal.fatG}g F
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {meal.focus ? (
                    <span className="text-[10px] text-sr-muted">{t("Focus Recipes · Allergen data unreviewed")}</span>
                  ) : meal.allergens.length > 0 ? (
                    meal.allergens.map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 rounded-md text-[10px] bg-[#FFB020]/15 text-[#FFB020] capitalize"
                      >
                        {t("Contains") + " "} {a}
                      </span>
                    ))
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#28DA8B]/15 text-[#28DA8B] flex items-center gap-1">
                      {t("No allergens listed")}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded-3xl bg-sr-panel border border-sr-line text-center text-xs text-sr-muted">
          <UtensilsCrossed size={24} className="mx-auto mb-2 text-sr-accent" />
          {t("No recipes matched your search & allergen filters. Try clearing one filter.")}
        </div>
      )}
      {limit < filteredMeals.length && (
        <button type="button" onClick={() => setLimit((visible) => visible + 24)} className="min-h-11 w-full rounded-xl border border-sr-line bg-sr-panel text-sm font-bold text-sr-ink">
          {t("Show more recipes")}
        </button>
      )}
    </div>
  );
};
