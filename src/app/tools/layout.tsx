import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free Fitness & Nutrition Calculators (Mifflin-St Jeor) | ShapeRadar",
  description:
    "Free Mifflin-St Jeor BMR, TDEE, daily calorie, weight loss (-300 kcal), muscle gain (+300 kcal), and macronutrient calculators (2 g/kg protein, 0.8 g/kg fat). Build your Team Garradas gym & nutrition plan.",
  alternates: {
    canonical: "https://www.shaperadar.com/tools"
  },
  openGraph: {
    title: "Free Mifflin-St Jeor BMR, TDEE, Calorie & Macro Calculators | ShapeRadar",
    description:
      "Calculate BMR, TDEE (1.2–1.9), weight loss, muscle gain, and personalized macros instantly with zero account required.",
    url: "https://www.shaperadar.com/tools",
    type: "website"
  }
};

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
