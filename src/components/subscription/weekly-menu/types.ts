

export type Recipe = {
  id: string;
  name: string;
  description?: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  sodium?: number;
  sugar?: number;
  servings: number;
  imageUrl?: string;
  goalTags?: string[];
  dietaryTags?: string[];
  cookingTags?: string[];
  ingredients?: Array<{
    name: string;
    isAllergen: boolean;
    quantity: number;
    unit: string;
  }>;
};
