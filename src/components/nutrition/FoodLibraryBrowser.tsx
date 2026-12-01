"use client";

import { MealPhoto } from "./MealPhoto";
import React, { useState, useMemo } from "react";
import { Search, Clock, ShieldCheck, Info, UtensilsCrossed } from "lucide-react";
import { MEAL_DATABASE } from "@/lib/nutrition/database";
import { DietType, AllergenType, MealRecipe } from "@/lib/nutrition/types";

interface FoodLibraryBrowserProps {
  onSelectRecipe: (meal: MealRecipe) => void;
}

export const FoodLibraryBrowser: React.FC<FoodLibraryBrowserProps> = ({ onSelectRecipe }) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | MealRecipe["category"]>("all");
  const [dietFilter, setDietFilter] = useState<"all" | DietType>("all");
  const [excludeAllergen, setExcludeAllergen] = useState<AllergenType | "none">("none");

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MEAL_DATABASE.filter((m) => {
      if (category !== "all" && m.category !== category) return false;
      if (dietFilter === "non_vegetarian") {
        if (m.dietaryTags.includes("vegetarian") || m.dietaryTags.includes("vegan")) return false;
        if (!m.dietaryTags.includes("non_vegetarian") && !m.dietaryTags.includes("pescatarian")) return false;
      } else if (dietFilter !== "all" && !m.dietaryTags.includes(dietFilter)) {
        return false;
      }
      if (excludeAllergen !== "none" && m.allergens.includes(excludeAllergen)) return false;
      if (q) {
        const text = `${m.name} ${m.description} ${m.ingredients.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [search, category, dietFilter, excludeAllergen]);

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-sr-panel border border-sr-line flex items-start gap-2.5 text-xs text-sr-muted">
        <Info size={16} className="text-sr-accent shrink-0 mt-0.5" />
        <span>
          <strong className="text-sr-ink">General Recipe &amp; Food Library:</strong> Browse estimated nutrition per serving and check the ingredient and allergen details. Browsing general foods here is distinct from professionally approved clinical nutrition plans.
        </span>
      </div>

      {/* Search & Filter Controls */}
      <div className="ios-glass-card rounded-3xl p-4 border border-sr-line space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sr-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search European recipes or ingredients (e.g. salmon, skyr, chickpeas)..."
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink focus:border-sr-accent focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="all">All Categories</option>
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
          </select>

          <select
            value={dietFilter}
            onChange={(e) => setDietFilter(e.target.value as any)}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="all">All Diets</option>
            <option value="flexible">Flexible</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="non_vegetarian">Non-vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="pescatarian">Pescatarian</option>
          </select>

          <select
            value={excludeAllergen}
            onChange={(e) => setExcludeAllergen(e.target.value as any)}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
          >
            <option value="none">No Extra Allergen Exclusion</option>
            <option value="dairy">Dairy-Free Only</option>
            <option value="gluten">Gluten-Free Only</option>
            <option value="nuts">Nut-Free Only</option>
            <option value="eggs">Egg-Free Only</option>
            <option value="soy">Soy-Free Only</option>
            <option value="fish">Fish-Free Only</option>
          </select>
        </div>
      </div>

      {/* Results Grid */}
      <div className="text-xs font-mono text-sr-muted px-1">
        Showing {filteredMeals.length} of {MEAL_DATABASE.length} foods &amp; recipes
      </div>

      {filteredMeals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMeals.map((meal) => (
            <button
              key={meal.id}
              type="button"
              onClick={() => onSelectRecipe(meal)}
              className="text-left ios-glass-card rounded-3xl p-4 border border-sr-line hover:border-sr-accent/70 transition-all space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="uppercase px-2 py-0.5 rounded-full bg-sr-accent/15 text-sr-accent">
                    {meal.category}
                  </span>
                  <span className="text-sr-muted flex items-center gap-1">
                    <Clock size={11} /> {meal.prepTimeMinutes} min
                  </span>
                </div>
                <div className="flex items-center gap-2"><MealPhoto recipeId={meal.id} /><h4 className="text-sm font-bold text-sr-ink">{meal.name}</h4></div>
                <p className="text-xs text-sr-muted line-clamp-2">{meal.description}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-sr-line/40 w-full">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-sr-ink font-bold">{meal.calories} kcal / serving</span>
                  <span className="text-sr-accent">
                    {meal.proteinG}g P · {meal.carbsG}g C · {meal.fatG}g F
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {meal.allergens.length > 0 ? (
                    meal.allergens.map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 rounded-md text-[10px] bg-[#FFB020]/15 text-[#FFB020] capitalize"
                      >
                        Contains {a}
                      </span>
                    ))
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#28DA8B]/15 text-[#28DA8B] flex items-center gap-1">
                      <ShieldCheck size={10} /> Top-8 Allergen Free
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
          No recipes matched your search &amp; allergen filters. Try clearing one filter.
        </div>
      )}
    </div>
  );
};
