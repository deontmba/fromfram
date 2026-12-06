"use client";

import { X } from "lucide-react";
import type { Recipe } from "./types";
import { RecipeImage } from "./RecipeImage";

// ---------- Detail Modal ----------
export function DetailModal({
  recipe,
  isSelected,
  onClose,
  onToggleSelect,
}: {
  recipe: Recipe;
  isSelected: boolean;
  onClose: () => void;
  onToggleSelect: () => void;
}) {
  const nutrients: Array<[string, number | undefined, string]> = [
    ["Kalori", recipe.calories, "kkal"],
    ["Protein", recipe.protein, "g"],
    ["Karbo", recipe.carbs, "g"],
    ["Lemak", recipe.fat, "g"],
    ["Serat", recipe.fiber, "g"],
    ["Gula", recipe.sugar, "g"],
    ["Natrium", recipe.sodium, "mg"],
  ];

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-neutral-900/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={recipe.name} className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="relative h-52 shrink-0 bg-neutral-100">
          <RecipeImage recipe={recipe} sizes="512px" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-neutral-700 shadow transition hover:bg-white"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <h3 className="text-xl font-bold leading-tight text-neutral-900">{recipe.name}</h3>
          {recipe.description ? <p className="mt-2 text-sm leading-6 text-neutral-600">{recipe.description}</p> : null}

          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-400">Nilai gizi per porsi</p>
          <dl className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {nutrients
              .filter(([, value]) => value !== undefined)
              .map(([label, value, unit]) => (
                <div key={label} className="rounded-xl bg-neutral-50 px-3 py-2">
                  <dt className="text-xs text-neutral-500">{label}</dt>
                  <dd className="text-sm font-semibold text-neutral-900">
                    {value} <span className="font-normal text-neutral-500">{unit}</span>
                  </dd>
                </div>
              ))}
          </dl>

          {recipe.ingredients && recipe.ingredients.length > 0 ? (
            <>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-400">Bahan</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {recipe.ingredients.map((ing, i) => (
                  <li
                    key={i}
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      ing.isAllergen ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-neutral-100 text-neutral-700"
                    }`}
                  >
                    {ing.name} {ing.quantity} {ing.unit}
                    {ing.isAllergen ? <span className="ml-1 font-semibold">(alergen)</span> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <div className="border-t border-neutral-100 p-4">
          <button
            type="button"
            onClick={() => {
              onToggleSelect();
              onClose();
            }}
            className={`h-11 w-full rounded-xl text-[0.95rem] font-semibold transition ${
              isSelected
                ? "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                : "bg-[#13b987] text-white hover:bg-[#0f996f]"
            }`}
          >
            {isSelected ? "Batal pilih" : "Pilih menu ini"}
          </button>
        </div>
      </div>
    </div>
  );
}
