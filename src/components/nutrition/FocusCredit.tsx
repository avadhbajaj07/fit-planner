export function FocusCredit({ recipeUrl }: { recipeUrl?: string }) {
  return (
    <p className="text-xs leading-relaxed text-sr-muted">
      Recipes and photos by{" "}
      <a className="underline underline-offset-2" href="https://focusathletics.app/en/recipes/dataset">Focus Recipes v1.0</a>
      {" · "}
      <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
      {" · Adapted for Shape Radar."}
      {recipeUrl && <>{" "}<a className="underline underline-offset-2" href={recipeUrl}>Original recipe</a></>}
    </p>
  );
}
