"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@/lib/errors";

// ─── Types ────────────────────────────────────────────────────────────────────

export type KpiItem = {
  label: string;
  value: string;
  delta: string;
};

export type ActivityItem = {
  text: string;
  time: string;
  type: "recipe" | "menu";
};

export type IngredientOption = {
  id: string;
  name: string;
  origin: string;
  supplierName: string;
  isAllergen: boolean;
  stockKg: number;
  pricePerKg: number;
};

export type IngredientFormData = {
  id: string;
  name: string;
  origin: string;
  supplierName: string;
  isAllergen: boolean;
  stockKg: string;
  pricePerKg: string;
};

export type RecipeIngredientEntry = {
  ingredientId: string;
  quantity: number;
  unit: string;
  quantityInKg: number;
};

export type RecipeRow = {
  id: string;
  name: string;
  description: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  sodium?: number;
  sugar?: number;
  micronutrients?: Record<string, string> | null;
  servings: number;
  prepTimeMinutes: number;
  imageUrl: string | null;
  ingredients?: Array<{
    quantity: number;
    quantityInKg: number;
    unit: string;
    ingredient: { id: string; name: string };
  }>;
};

export type WeeklyMenuItem = {
  id: string;
  recipeName: string;
  calories: number;
  protein: number;
  suitableGoals: string[];
};

export type WeeklyMenuGroup = {
  weekStartDate: string;
  weekEndDate: string;
  isActiveWeek: boolean;
  menus: WeeklyMenuItem[];
};

export type GoalOption = {
  id: string;
  name: string;
};

export type RecipeFormData = {
  id: string;
  name: string;
  description: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  sodium: string;
  sugar: string;
  micronutrients: Record<string, string>;
  servings: string;
  prepTimeMinutes: string;
  imageUrl: string;
  ingredients: RecipeIngredientEntry[];
};

export type MenuFormData = {
  recipeId: string;
  weekStartDate: string;
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useNutritionistData() {
  // ── Dashboard ──────────────────────────────────────────────────────────────
  const [dashboardKpis, setDashboardKpis] = useState<KpiItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setIsDashboardLoading(true);
    try {
      const [kpiRes, actRes] = await Promise.all([
        fetch("/api/nutritionist/dashboard/kpis", { credentials: "include" }),
        fetch("/api/nutritionist/dashboard/activities", { credentials: "include" }),
      ]);

      if (kpiRes.ok) {
        const kpiJson = await kpiRes.json();
        const d = kpiJson.data ?? kpiJson;
        setDashboardKpis([
          { label: "Total Resep", value: String(d.totalRecipes ?? 0), delta: "" },
          { label: "Menu Mingguan", value: String(d.weeklyMenusCount ?? 0), delta: "" },
          { label: "Pengguna Aktif", value: String(d.activeUsers ?? 0), delta: "" },
        ]);
      }

      if (actRes.ok) {
        const actJson = await actRes.json();
        setActivities(actJson.data ?? []);
      }
    } catch (err) {
      console.error("[useNutritionistData] fetchDashboard", err);
    } finally {
      setIsDashboardLoading(false);
    }
  }, []);

  // ── Recipes ────────────────────────────────────────────────────────────────
  const [recipes, setRecipes] = useState<RecipeRow[]>([]);
  const [isRecipesLoading, setIsRecipesLoading] = useState(false);
  const [ingredientOptions, setIngredientOptions] = useState<IngredientOption[]>([]);
  const [isIngredientsLoading, setIsIngredientsLoading] = useState(false);

  const fetchIngredients = useCallback(async () => {
    setIsIngredientsLoading(true);
    try {
      const res = await fetch("/api/nutritionist/ingredients", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch ingredients");
      const json = await res.json();
      setIngredientOptions(json.data ?? []);
    } catch (err) {
      console.error("[useNutritionistData] fetchIngredients", err);
    } finally {
      setIsIngredientsLoading(false);
    }
  }, []);

  const saveIngredient = useCallback(
    async (form: IngredientFormData): Promise<{ ok: boolean; error?: string }> => {
      const method = form.id ? "PATCH" : "POST";
      const url = form.id
        ? `/api/nutritionist/ingredients/${form.id}`
        : "/api/nutritionist/ingredients";

      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: form.name,
            origin: form.origin,
            supplierName: form.supplierName,
            isAllergen: form.isAllergen,
            stockKg: parseFloat(form.stockKg) || 0,
            pricePerKg: parseFloat(form.pricePerKg) || 0,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: json.error ?? "Gagal menyimpan." };
        await fetchIngredients();
        return { ok: true };
      } catch {
        return { ok: false, error: "Terjadi kesalahan koneksi." };
      }
    },
    [fetchIngredients]
  );

  const deleteIngredient = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(`/api/nutritionist/ingredients/${id}`, {
          method: "DELETE",
          credentials: "include",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: json.error ?? "Gagal menghapus." };
        await fetchIngredients();
        return { ok: true };
      } catch {
        return { ok: false, error: "Terjadi kesalahan koneksi." };
      }
    },
    [fetchIngredients]
  );

  const fetchRecipes = useCallback(async () => {
    setIsRecipesLoading(true);
    try {
      const res = await fetch("/api/nutritionist/recipes", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch recipes");
      const json = await res.json();
      setRecipes(json.data ?? []);
    } catch (err) {
      console.error("[useNutritionistData] fetchRecipes", err);
    } finally {
      setIsRecipesLoading(false);
    }
  }, []);

  const saveRecipe = useCallback(
    async (form: RecipeFormData): Promise<{ ok: boolean; error?: string }> => {
      const method = form.id ? "PATCH" : "POST";
      const url = form.id
        ? `/api/nutritionist/recipes/${form.id}`
        : "/api/nutritionist/recipes";

      try {
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: form.name,
            description: form.description,
            calories: parseInt(form.calories) || 0,
            protein: parseFloat(form.protein) || 0,
            carbs: parseFloat(form.carbs) || 0,
            fat: parseFloat(form.fat) || 0,
            fiber: parseFloat(form.fiber) || 0,
            sodium: parseFloat(form.sodium) || 0,
            sugar: parseFloat(form.sugar) || 0,
            micronutrients: Object.keys(form.micronutrients || {}).length > 0 ? form.micronutrients : null,
            servings: parseInt(form.servings) || 1,
            imageUrl: form.imageUrl || undefined,
            ingredients: form.ingredients.length > 0 ? form.ingredients : undefined,
            prepTimeMinutes: parseInt(form.prepTimeMinutes, 10) || 0,
          }),
        });
        const json: { error?: string } = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: json.error ?? "Gagal menyimpan resep." };
        }

        await fetchRecipes();
        return { ok: true };
      } catch (err) {
        console.error("[useNutritionistData] saveRecipe", err);
        return {
          ok: false,
          error: errorMessage(err, "Terjadi kesalahan koneksi saat menyimpan resep."),
        };
      }
    },
    [fetchRecipes]
  );

  const deleteRecipe = useCallback(
    async (id: string): Promise<boolean> => {
      const res = await fetch(`/api/nutritionist/recipes/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) return false;
      await fetchRecipes();
      return true;
    },
    [fetchRecipes]
  );

  // ── Weekly Menus ───────────────────────────────────────────────────────────
  const [weeklyMenus, setWeeklyMenus] = useState<WeeklyMenuGroup[]>([]);
  const [weeklyGoals, setWeeklyGoals] = useState<GoalOption[]>([]);
  const [isWeeklyMenuLoading, setIsWeeklyMenuLoading] = useState(false);

  const fetchWeeklyMenus = useCallback(async () => {
    setIsWeeklyMenuLoading(true);
    try {
      const res = await fetch("/api/nutritionist/weekly-menus", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch weekly menus");
      const json = await res.json() as { data?: WeeklyMenuGroup[]; goals?: GoalOption[] };
      setWeeklyMenus(json.data ?? []);
      setWeeklyGoals(json.goals ?? []);
    } catch (err) {
      console.error("[useNutritionistData] fetchWeeklyMenus", err);
    } finally {
      setIsWeeklyMenuLoading(false);
    }
  }, []);

  const addMenu = useCallback(
    async (form: MenuFormData): Promise<boolean> => {
      const res = await fetch("/api/nutritionist/weekly-menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipeId: form.recipeId,
          weekStartDate: form.weekStartDate || new Date().toISOString(),
        }),
      });
      if (!res.ok) return false;
      await fetchWeeklyMenus();
      return true;
    },
    [fetchWeeklyMenus]
  );

  const deleteMenu = useCallback(
    async (id: string): Promise<boolean> => {
      const res = await fetch(`/api/nutritionist/weekly-menus/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) return false;
      await fetchWeeklyMenus();
      return true;
    },
    [fetchWeeklyMenus]
  );

  const deleteWholeWeek = useCallback(
    async (weekStartDate: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/nutritionist/weekly-menus?weekStartDate=${encodeURIComponent(weekStartDate)}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (!res.ok) return false;
        await fetchWeeklyMenus();
        return true;
      } catch {
        return false;
      }
    },
    [fetchWeeklyMenus]
  );

  const autoGenerateMenu = useCallback(
    async (): Promise<{ success: boolean; message: string; weekStartDate?: string }> => {
      try {
        const res = await fetch("/api/nutritionist/weekly-menus/auto-generate", {
          method: "POST",
          credentials: "include",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            success: false,
            message: data.error || "Gagal meng-generate menu otomatis.",
          };
        }
        await fetchWeeklyMenus();
        return {
          success: true,
          message: data.message || "Berhasil meng-generate menu otomatis.",
          weekStartDate: data.weekStartDate,
        };
      } catch (err) {
        console.error("[useNutritionistData] autoGenerateMenu error:", err);
        return {
          success: false,
          message: errorMessage(err, "Terjadi kesalahan koneksi saat meng-generate menu."),
        };
      }
    },
    [fetchWeeklyMenus]
  );

  return {
    // Dashboard
    dashboardKpis,
    activities,
    isDashboardLoading,
    fetchDashboard,

    // Recipes
    recipes,
    isRecipesLoading,
    fetchRecipes,
    saveRecipe,
    deleteRecipe,

    // Ingredients
    ingredientOptions,
    isIngredientsLoading,
    fetchIngredients,
    saveIngredient,
    deleteIngredient,

    // Weekly Menus
    weeklyMenus,
    weeklyGoals,
    isWeeklyMenuLoading,
    fetchWeeklyMenus,
    addMenu,
    deleteMenu,
    deleteWholeWeek,
    autoGenerateMenu,
  };
}