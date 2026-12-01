import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";

const recipePhotos: Record<string, { src: string; alt: string }> = {
  bf_greek_yogurt_bowl: {
    src: "/images/nutrition/yogurt-berries.webp",
    alt: "Illustrative serving of Greek yogurt topped with berries",
  },
};

export function MealPhoto({ recipeId, large = false }: { recipeId: string; large?: boolean }) {
  const photo = recipePhotos[recipeId];
  if (!photo && large) return null;
  return (
    <div className={large ? "mb-4" : "shrink-0"}>
      <div className={large
        ? "relative h-44 overflow-hidden rounded-xl bg-sr-canvas"
        : "relative grid size-12 place-items-center overflow-hidden rounded-xl border border-sr-line bg-sr-canvas"}>
        {photo ? (
          <Image src={photo.src} alt={large ? photo.alt : ""} fill sizes={large ? "480px" : "48px"} className="object-cover" />
        ) : (
          <UtensilsCrossed aria-hidden="true" size={17} className="text-sr-muted" />
        )}
      </div>
      {large && <p className="mt-1 text-xs text-sr-muted">Serving illustration</p>}
    </div>
  );
}
