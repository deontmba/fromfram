"use client";

import { Check, Minus, Plus } from "lucide-react";
import type { Recipe } from "./types";
import { RecipeImage } from "./RecipeImage";

// ---------- Menu Card ----------
export function MenuCard({
  recipe,
  portions,
  maxPortions,
  onSelect,
  onOpenDetail,
}: {
  recipe: Recipe;
  portions: number;
  maxPortions: number;
  onSelect: (recipeId: string, portions: number) => void;
  onOpenDetail: (recipe: Recipe) => void;
}) {
  const isSelected = portions > 0;
  const isDisabled = !isSelected && maxPortions <= 0;

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition ${
        isSelected
          ? "border-[#13b987] ring-1 ring-[#13b987]"
          : isDisabled
            ? "border-neutral-200 opacity-50"
            : "border-neutral-200 hover:border-neutral-300 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]"
      }`}
    >
      <button type="button" onClick={() => onOpenDetail(recipe)} className="relative aspect-[4/3] w-full bg-neutral-100 text-left" aria-label={`Detail ${recipe.name}`}>
        <RecipeImage recipe={recipe} sizes="(min-width: 1280px) 20vw, (min-width: 640px) 33vw, 50vw" />
        {isSelected ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#13b987] px-2 py-0.5 text-xs font-semibold text-white">
            <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
            {portions} porsi
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-neutral-900">{recipe.name}</h3>
        <p className="mt-1 text-xs text-neutral-500">
          {recipe.calories} kkal · {recipe.protein} g protein
        </p>
        <button type="button" onClick={() => onOpenDetail(recipe)} className="mt-1 w-fit text-xs font-medium text-[#07845e] hover:underline">
          Lihat detail
        </button>

        <div className="mt-auto pt-3">
          {isSelected ? (
            <div className="flex items-center justify-between rounded-xl border border-neutral-200">
              <button
                type="button"
                aria-label="Kurangi porsi"
                onClick={() => onSelect(recipe.id, Math.max(0, portions - 1))}
                className="grid h-9 w-10 place-items-center text-neutral-700 transition hover:bg-neutral-50"
              >
                <Minus aria-hidden="true" className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-neutral-900">{portions}</span>
              <button
                type="button"
                aria-label="Tambah porsi"
                onClick={() => onSelect(recipe.id, Math.min(maxPortions, portions + 1))}
                disabled={portions >= maxPortions}
                className="grid h-9 w-10 place-items-center text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-30"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => !isDisabled && onSelect(recipe.id, 1)}
              className="h-9 w-full rounded-xl bg-[#13b987] text-sm font-semibold text-white transition hover:bg-[#0f996f] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
            >
              Pilih Menu Ini
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
