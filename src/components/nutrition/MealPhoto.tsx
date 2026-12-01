"use client";

import { useState } from "react";
import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";

const recipePhotos: Record<string, { src: string; alt: string; width: number; height: number }> = {
  bf_greek_yogurt_bowl: {
    src: "/images/nutrition/yogurt-berries.webp",
    alt: "Illustrative serving of Greek yogurt topped with berries",
    width: 640,
    height: 640,
  },
};

export function MealPhoto({ recipeId, large = false, focusImage }: { recipeId: string; large?: boolean; focusImage?: string }) {
  const [failedImage, setFailedImage] = useState<string>();
  const photo = focusImage ? {
    src: focusImage,
    alt: "Photo of the recipe from Focus Recipes",
    width: 640,
    height: 640,
  } : recipePhotos[recipeId];
  const imageAvailable = photo && photo.src !== failedImage;
  if (large) {
    if (!photo) return null;
    if (!imageAvailable) return <p className="mb-4 text-xs text-sr-muted">Recipe photo unavailable.</p>;

    return (
      <figure className="mb-4">
        <Image
          {...photo}
          sizes="(max-width: 512px) calc(100vw - 48px), 464px"
          className="h-auto w-full rounded-xl"
          onError={() => setFailedImage(photo.src)}
        />
        <figcaption className="mt-1 text-xs text-sr-muted">{focusImage ? "Photo from Focus Recipes" : "Serving illustration"}</figcaption>
      </figure>
    );
  }

  return (
    <div className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-sr-line bg-sr-canvas">
      {imageAvailable ? (
        <Image src={photo.src} alt="" fill sizes="48px" className="object-cover" onError={() => setFailedImage(photo.src)} />
      ) : (
        <UtensilsCrossed aria-hidden="true" size={17} className="text-sr-muted" />
      )}
    </div>
  );
}
