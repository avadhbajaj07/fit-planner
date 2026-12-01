import { readFile, writeFile } from "node:fs/promises";

const datasetUrl = "https://focusathletics.app/en/recipes/dataset";
const downloadUrl = "https://focusathletics.app/data/focus-recipes.json";
const licenseUrl = "https://creativecommons.org/licenses/by/4.0/";
const imageOrigin = "https://ylushaayhmufwdmuqafv.supabase.co";
const imagePath = "/storage/v1/object/public/focus-recipes/";
const inputFile = process.argv[2];
const response = inputFile ? null : await fetch(downloadUrl, { signal: AbortSignal.timeout(20000) });
if (response && !response.ok) throw new Error(`Focus download returned ${response.status}`);
const dataset = inputFile ? JSON.parse(await readFile(inputFile, "utf8")) : await response.json();

if (dataset.version !== "1.0" || dataset.license !== "CC BY 4.0" ||
    !Array.isArray(dataset.recipes) || dataset.count !== 500 || dataset.recipes.length !== dataset.count) {
  throw new Error("Unexpected Focus dataset version, licence or recipe count");
}

const categories = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snacks: "snack", desserts: "snack", shakes: "snack" };
const ids = new Set();
function textList(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && item.trim());
}

const recipes = dataset.recipes.map((row) => {
  const image = new URL(row.image);
  const source = new URL(row.url_en);
  if (typeof row.id !== "string" || !row.id || ids.has(row.id) ||
      typeof row.title_en !== "string" || !row.title_en.trim() ||
      typeof row.description_en !== "string" || typeof row.cuisine !== "string" || !row.cuisine ||
      !textList(row.ingredients_en) || !textList(row.steps_en) ||
      !Array.isArray(row.categories) || !Array.isArray(row.dietary) ||
      image.origin !== imageOrigin || !image.pathname.startsWith(imagePath) || image.search ||
      source.origin !== "https://focusathletics.app" || !source.pathname.startsWith("/en/recipes/") ||
      !Number.isInteger(row.servings) || row.servings < 1 ||
      [row.kcal, row.protein_g, row.carbs_g, row.fat_g, row.prep_minutes, row.cook_minutes]
        .some((amount) => typeof amount !== "number" || !Number.isFinite(amount) || amount < 0)) {
    throw new Error(`Invalid Focus recipe ${row.id}`);
  }
  ids.add(row.id);

  const mealTypes = [...new Set(row.categories.flatMap((key) => categories[key] ? [categories[key]] : []))];
  if (!mealTypes.length) throw new Error(`Missing meal type for ${row.id}`);
  const dietaryTags = ["flexible"];
  if (row.dietary.includes("vegan")) dietaryTags.push("vegan");
  if (row.dietary.includes("vegetarian") || row.dietary.includes("vegan")) dietaryTags.push("vegetarian");

  return {
    id: `focus:${row.id}`,
    name: row.title_en,
    category: mealTypes[0],
    prepTimeMinutes: row.prep_minutes,
    calories: row.kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
    dietaryTags,
    allergens: [],
    ingredients: row.ingredients_en.map((ingredient) => {
      const separator = ingredient.indexOf(": ");
      return separator < 0
        ? { name: ingredient, quantity: "" }
        : { name: ingredient.slice(0, separator), quantity: ingredient.slice(separator + 2) };
    }),
    instructions: row.steps_en,
    substitutions: [],
    description: row.description_en,
    focus: {
      cuisine: row.cuisine,
      categories: mealTypes,
      servings: row.servings,
      cookMinutes: row.cook_minutes,
      image: image.href,
      recipeUrl: source.href,
    },
  };
});

const output = {
  attribution: "Focus Recipes v1.0 (2026), Focus. Adapted for Shape Radar: English fields selected, categories and ingredients reformatted.",
  source: datasetUrl,
  license: licenseUrl,
  recipes,
};
await writeFile(new URL("../public/data/focus-recipes-v1.json", import.meta.url), JSON.stringify(output) + "\n");
console.log(`Imported ${recipes.length} Focus recipes for library browsing.`);
