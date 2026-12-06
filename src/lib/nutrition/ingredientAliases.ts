const ingredientNames: Record<string, string[]> = {
  mushroom: ["cogumelo", "cogumelos", "pilz", "pilze", "champignon", "champignons", "fungo", "funghi"],
  cilantro: ["coentro", "coentros", "koriander", "coriandre", "coriandolo"],
  olive: ["azeitona", "azeitonas", "oliven", "oliva", "olive", "olives"],
  milk: ["leite", "milch", "lait", "latte"],
  egg: ["ovo", "ovos", "ei", "eier", "œuf", "œufs", "oeuf", "oeufs", "uovo", "uova"],
  peanut: ["amendoim", "amendoins", "erdnuss", "erdnüsse", "arachide", "arachides"],
  almond: ["amêndoa", "amêndoas", "mandel", "mandeln", "amande", "amandes", "mandorla", "mandorle"],
  walnut: ["noz", "nozes", "walnuss", "walnüsse", "noix", "noce", "noci"],
  soy: ["soja", "soia"],
  garlic: ["alho", "knoblauch", "ail", "aglio"],
  onion: ["cebola", "cebolas", "zwiebel", "zwiebeln", "oignon", "oignons", "cipolla", "cipolle"],
  shrimp: ["camarão", "camarões", "garnele", "garnelen", "crevette", "crevettes", "gambero", "gamberi"],
  salmon: ["salmão", "lachs", "saumon", "salmone"],
  tuna: ["atum", "thunfisch", "thon", "tonno"],
  wheat: ["trigo", "weizen", "blé", "grano", "frumento"],
};

export function normalizeIngredientText(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

const canonicalByAlias = new Map(
  Object.entries(ingredientNames).flatMap(([ingredient, aliases]) =>
    aliases.map((alias) => [normalizeIngredientText(alias), ingredient] as const),
  ),
);

export function resolveIngredientAlias(value: string): string {
  const normalized = normalizeIngredientText(value);
  return canonicalByAlias.get(normalized) ?? normalized;
}
