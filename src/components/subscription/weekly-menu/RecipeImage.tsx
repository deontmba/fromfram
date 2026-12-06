"use client";

import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import type { Recipe } from "./types";

export function RecipeImage({ recipe, sizes }: { recipe: Recipe; sizes: string }) {
  return recipe.imageUrl ? (
    <Image src={recipe.imageUrl} alt={recipe.name} fill sizes={sizes} className="object-cover" />
  ) : (
    <div className="flex h-full items-center justify-center text-neutral-400">
      <UtensilsCrossed aria-hidden="true" className="h-8 w-8" />
    </div>
  );
}
