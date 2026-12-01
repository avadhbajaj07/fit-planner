import type { MealRecipe } from "./types";

export const EXPANDED_RECIPES: MealRecipe[] = [
  {
    id: "bf_berry_banana_soy_smoothie",
    name: "Berry & Banana Soy Smoothie",
    category: "breakfast",
    prepTimeMinutes: 5,
    calories: 340,
    proteinG: 14,
    carbsG: 55,
    fatG: 8,
    dietaryTags: ["vegan", "vegetarian", "flexible"],
    allergens: ["soy"],
    ingredients: [
      { name: "Unsweetened soy milk", quantity: "300 ml" },
      { name: "Banana", quantity: "1 medium" },
      { name: "Frozen mixed berries", quantity: "120 g" },
      { name: "Hemp hearts", quantity: "15 g" }
    ],
    instructions: ["Blend the soy milk, banana, berries and hemp hearts until smooth.", "Pour into a glass and serve."],
    substitutions: [],
    description: "A quick breakfast smoothie with mixed berries, banana and hemp hearts."
  },
  {
    id: "bf_mushroom_spinach_eggs",
    name: "Mushroom & Spinach Scrambled Eggs on Rye",
    category: "breakfast",
    prepTimeMinutes: 15,
    calories: 395,
    proteinG: 21,
    carbsG: 36,
    fatG: 18,
    dietaryTags: ["vegetarian", "flexible"],
    allergens: ["eggs", "gluten"],
    ingredients: [
      { name: "Eggs", quantity: "2 large" },
      { name: "Sliced mushrooms", quantity: "100 g" },
      { name: "Baby spinach", quantity: "50 g" },
      { name: "Rye bread", quantity: "2 slices (70 g)" },
      { name: "Olive oil", quantity: "1 tsp" }
    ],
    instructions: ["Toast the rye bread while sautéing the mushrooms and spinach in the oil.", "Add beaten eggs and stir over low heat until set. Serve over the toast."],
    substitutions: [],
    description: "Warm mushrooms and wilted spinach folded into eggs, served on rye toast."
  },
  {
    id: "bf_turkey_pepper_egg_wrap",
    name: "Turkey, Pepper & Egg Breakfast Wrap",
    category: "breakfast",
    prepTimeMinutes: 15,
    calories: 410,
    proteinG: 34,
    carbsG: 35,
    fatG: 15,
    dietaryTags: ["non_vegetarian", "flexible"],
    allergens: ["eggs", "gluten"],
    ingredients: [
      { name: "Cooked turkey breast", quantity: "80 g" },
      { name: "Eggs", quantity: "2 large" },
      { name: "Red bell pepper", quantity: "60 g" },
      { name: "Whole-wheat tortilla", quantity: "1 medium (50 g)" }
    ],
    instructions: ["Sauté chopped pepper in a nonstick pan, then stir in beaten eggs until set.", "Warm the tortilla and fill it with the egg mixture and sliced cooked turkey."],
    substitutions: [],
    description: "A warm breakfast wrap filled with turkey breast, scrambled eggs and sweet red pepper."
  },
  {
    id: "lunch_chicken_rice_vegetables",
    name: "Chicken, Brown Rice & Roasted Vegetable Bowl",
    category: "lunch",
    prepTimeMinutes: 30,
    calories: 565,
    proteinG: 50,
    carbsG: 56,
    fatG: 14,
    dietaryTags: ["non_vegetarian", "flexible"],
    allergens: [],
    ingredients: [
      { name: "Cooked chicken breast", quantity: "145 g" },
      { name: "Cooked brown rice", quantity: "180 g" },
      { name: "Broccoli, carrots and bell pepper", quantity: "180 g total" },
      { name: "Olive oil", quantity: "2 tsp" },
      { name: "Lemon juice", quantity: "1 tbsp" }
    ],
    instructions: ["Toss the chopped vegetables with olive oil and roast until tender.", "Serve over brown rice with sliced cooked chicken and lemon juice."],
    substitutions: [],
    description: "A rice bowl with sliced chicken, roasted broccoli, carrots and peppers."
  },
  {
    id: "lunch_roasted_vegetable_feta_couscous",
    name: "Roasted Vegetable & Feta Couscous",
    category: "lunch",
    prepTimeMinutes: 25,
    calories: 475,
    proteinG: 17,
    carbsG: 62,
    fatG: 18,
    dietaryTags: ["vegetarian", "flexible"],
    allergens: ["dairy", "gluten"],
    ingredients: [
      { name: "Dry whole-wheat couscous", quantity: "75 g" },
      { name: "Courgette and bell pepper", quantity: "200 g total" },
      { name: "Feta made with vegetarian rennet", quantity: "45 g" },
      { name: "Olive oil", quantity: "1 tsp" },
      { name: "Lemon juice and fresh parsley", quantity: "To taste" }
    ],
    instructions: ["Roast the chopped vegetables in olive oil and prepare the couscous according to its packet.", "Toss together with crumbled feta, parsley and lemon."],
    substitutions: [],
    description: "Fluffy whole-wheat couscous with sweet roasted vegetables, lemon and feta."
  },
  {
    id: "lunch_tofu_chickpea_bowl",
    name: "Roasted Tofu & Chickpea Bowl",
    category: "lunch",
    prepTimeMinutes: 30,
    calories: 500,
    proteinG: 34,
    carbsG: 48,
    fatG: 20,
    dietaryTags: ["vegan", "vegetarian", "flexible"],
    allergens: ["soy"],
    ingredients: [
      { name: "Firm tofu", quantity: "170 g" },
      { name: "Cooked chickpeas, drained", quantity: "130 g" },
      { name: "Carrot, broccoli and red cabbage", quantity: "170 g total" },
      { name: "Olive oil", quantity: "1 tsp" },
      { name: "Lemon juice", quantity: "1 tbsp" }
    ],
    instructions: ["Roast cubed tofu, chickpeas, carrot and broccoli in the oil until golden and the vegetables are tender.", "Serve with shredded red cabbage and a squeeze of lemon."],
    substitutions: [],
    description: "Roasted tofu and chickpeas with broccoli, carrot and crisp red cabbage."
  },
  {
    id: "din_salmon_quinoa_avocado",
    name: "Roasted Salmon with Quinoa & Avocado",
    category: "dinner",
    prepTimeMinutes: 25,
    calories: 555,
    proteinG: 39,
    carbsG: 37,
    fatG: 27,
    dietaryTags: ["pescatarian", "flexible"],
    allergens: ["fish"],
    ingredients: [
      { name: "Salmon fillet", quantity: "150 g" },
      { name: "Cooked quinoa", quantity: "145 g" },
      { name: "Avocado", quantity: "50 g" },
      { name: "Cucumber and baby spinach", quantity: "100 g total" },
      { name: "Lemon juice and fresh dill", quantity: "To taste" }
    ],
    instructions: ["Roast the salmon until cooked through.", "Serve with quinoa, sliced avocado, cucumber and spinach. Finish with lemon and dill."],
    substitutions: [],
    description: "Roasted salmon over quinoa with avocado, cucumber and fresh greens."
  },
  {
    id: "din_white_bean_mushroom_barley",
    name: "Mushroom, Barley & White Bean Pilaf",
    category: "dinner",
    prepTimeMinutes: 35,
    calories: 475,
    proteinG: 19,
    carbsG: 80,
    fatG: 11,
    dietaryTags: ["vegan", "vegetarian", "flexible"],
    allergens: ["gluten"],
    ingredients: [
      { name: "Cooked pearl barley", quantity: "170 g" },
      { name: "Cooked cannellini beans, drained", quantity: "140 g" },
      { name: "Chestnut mushrooms", quantity: "150 g" },
      { name: "Olive oil", quantity: "2 tsp" },
      { name: "Garlic and fresh thyme", quantity: "To taste" }
    ],
    instructions: ["Brown sliced mushrooms in olive oil with garlic and thyme.", "Stir in the cooked barley and beans and heat through."],
    substitutions: [],
    description: "A warm barley pilaf with browned mushrooms, white beans and thyme."
  },
  {
    id: "din_spinach_ricotta_pasta",
    name: "Spinach & Ricotta Whole-Wheat Pasta",
    category: "dinner",
    prepTimeMinutes: 20,
    calories: 510,
    proteinG: 24,
    carbsG: 64,
    fatG: 18,
    dietaryTags: ["vegetarian", "flexible"],
    allergens: ["gluten", "dairy"],
    ingredients: [
      { name: "Dry whole-wheat penne (egg-free)", quantity: "80 g" },
      { name: "Vegetarian ricotta", quantity: "110 g" },
      { name: "Baby spinach", quantity: "100 g" },
      { name: "Cherry tomatoes", quantity: "100 g" },
      { name: "Olive oil", quantity: "1 tsp" }
    ],
    instructions: ["Cook the pasta and reserve a spoonful of cooking water.", "Sauté tomatoes and spinach in oil. Stir in ricotta, pasta and the reserved water."],
    substitutions: [],
    description: "Creamy ricotta and spinach pasta with lightly blistered cherry tomatoes."
  },
  {
    id: "din_turkey_meatballs_polenta",
    name: "Herbed Turkey Meatballs with Tomato Polenta",
    category: "dinner",
    prepTimeMinutes: 35,
    calories: 515,
    proteinG: 42,
    carbsG: 47,
    fatG: 17,
    dietaryTags: ["non_vegetarian", "flexible"],
    allergens: [],
    ingredients: [
      { name: "Lean ground turkey", quantity: "170 g" },
      { name: "Dry polenta", quantity: "55 g" },
      { name: "Crushed tomatoes", quantity: "160 g" },
      { name: "Olive oil", quantity: "1 tsp" },
      { name: "Garlic, oregano and parsley", quantity: "To taste" }
    ],
    instructions: ["Season the turkey and shape into small meatballs. Brown in the oil, then simmer in the tomatoes until cooked through.", "Cook the polenta according to the packet and top with the meatballs and sauce."],
    substitutions: [],
    description: "Turkey meatballs in an herbed tomato sauce served over soft polenta."
  },
  {
    id: "snack_hummus_veg",
    name: "Lemon Hummus with Carrot & Cucumber",
    category: "snack",
    prepTimeMinutes: 5,
    calories: 185,
    proteinG: 6,
    carbsG: 23,
    fatG: 9,
    dietaryTags: ["vegan", "vegetarian", "flexible"],
    allergens: ["other"],
    ingredients: [
      { name: "Hummus (contains sesame tahini)", quantity: "75 g" },
      { name: "Carrot sticks", quantity: "100 g" },
      { name: "Cucumber sticks", quantity: "100 g" },
      { name: "Lemon juice", quantity: "1 tsp" }
    ],
    instructions: ["Stir lemon juice into the hummus.", "Serve with the carrot and cucumber sticks for dipping."],
    substitutions: [],
    description: "A lemony sesame hummus dip with crisp carrot and cucumber sticks."
  },
  {
    id: "snack_yogurt_cucumber_crackers",
    name: "Herbed Greek Yogurt Dip with Rye Crispbread",
    category: "snack",
    prepTimeMinutes: 8,
    calories: 185,
    proteinG: 17,
    carbsG: 26,
    fatG: 2,
    dietaryTags: ["vegetarian", "flexible"],
    allergens: ["dairy", "gluten"],
    ingredients: [
      { name: "Plain 0% Greek yogurt", quantity: "150 g" },
      { name: "Rye crispbread", quantity: "2 pieces (24 g)" },
      { name: "Grated cucumber", quantity: "70 g" },
      { name: "Fresh dill and lemon juice", quantity: "To taste" }
    ],
    instructions: ["Squeeze excess moisture from the grated cucumber.", "Mix cucumber, yogurt, dill and lemon. Serve with the crispbread."],
    substitutions: [],
    description: "A chilled cucumber and dill yogurt dip served with crisp rye crackers."
  }
];
