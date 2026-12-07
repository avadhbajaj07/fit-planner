import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free Fitness & Nutrition Calculators | ShapeRadar",
  description:
    "Free BMR, TDEE, daily calorie, weight loss (-300 kcal), muscle gain (+300 kcal), and macronutrient calculators. Build your personalized gym & nutrition plan.",
  alternates: {
    canonical: "https://www.shaperadar.com/tools"
  },
  openGraph: {
    title: "Free BMR, TDEE, Calorie & Macro Calculators | ShapeRadar",
    description:
      "Calculate BMR, TDEE (1.2–1.9), weight loss, muscle gain, and personalized macros instantly with zero account required.",
    url: "https://www.shaperadar.com/tools",
    type: "website"
  }
};

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
