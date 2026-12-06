import type { MealSlot } from './deliverySchedule';
import type { DayKey } from './week';

export type MealSelectionInput = { day: DayKey; mealType: MealSlot; serving?: number; recipeId: string };

/** First selected recipe that is not on that week's menu, or null when all of them are. */
export function findUnavailableRecipe(selections: MealSelectionInput[], menuRecipeIds: Set<string>) {
  return selections.find((s) => !menuRecipeIds.has(s.recipeId))?.recipeId ?? null;
}

/**
 * The distinct day + meal slots in a save. A save replaces whole slots: every selection already
 * stored for a slot is deleted, then the submitted recipes are created, so a slot sent with two
 * recipes keeps both and a slot that is not sent is left alone.
 */
export function distinctSlots(selections: MealSelectionInput[]) {
  const seen = new Map<string, { day: DayKey; mealType: MealSlot }>();
  for (const { day, mealType } of selections) seen.set(`${day}:${mealType}`, { day, mealType });
  return [...seen.values()];
}
