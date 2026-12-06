"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
export function FocusCredit({ recipeUrl }: { recipeUrl?: string }) {
  const { t } = useLanguage();
  return (
    <p className="text-xs leading-relaxed text-sr-muted">
      {t("Recipes and photos by")}{" "}
      <a className="underline underline-offset-2" href="https://focusathletics.app/en/recipes/dataset">{t("Focus Recipes v1.0")}</a>
      {" · "}
      <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/">{t("CC BY 4.0")}</a>
      {t("· Adapted for Shape Radar.")}
      {recipeUrl && <>{" "}<a className="underline underline-offset-2" href={recipeUrl}>{t("Original recipe")}</a></>}
    </p>
  );
}
