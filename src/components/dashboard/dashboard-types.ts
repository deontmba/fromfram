

export type DayOfWeek = "SENIN" | "SELASA" | "RABU" | "KAMIS" | "JUMAT" | "SABTU" | "MINGGU";
type PlanType = "MINGGUAN" | "BULANAN" | "TAHUNAN";
type BackendDeliveryStatus = "PREPARING" | "SHIPPED" | "DELIVERED";
export type DeliveryStatus = "delivered" | "shipping" | "ready" | "unknown";

type DashboardUser = {
  id?: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  nutritionalProfile?: {
    weight?: number | null;
    height?: number | null;
    dailyCalorieNeed?: number | null;
    allergies?: string | null;
  } | null;
};

type DashboardSubscription = {
  id?: string;
  planType?: PlanType | string | null;
  servings?: number | null;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  pausedUntil?: string | null;
  goal?: {
    id?: string;
    name?: string | null;
    description?: string | null;
    minCalories?: number | null;
    maxCalories?: number | null;
  } | null;
};

type MealType = "LUNCH" | "DINNER";

type MealSelection = {
  id?: string;
  dayOfWeek?: DayOfWeek | string | null;
  mealType?: MealType | string | null;
  serving?: number | null;
  recipe?: {
    id?: string;
    name?: string | null;
    description?: string | null;
    calories?: number | null;
    protein?: number | null;
    imageUrl?: string | null;
    ingredients?: Array<{
      quantity: number;
      unit: string;
      ingredient: { name: string };
    }> | null;
  } | null;
};

export type DashboardWeeklyBox = {
  id?: string;
  weekStartDate?: string | null;
  weekEndDate?: string | null;
  selectionDeadline?: string | null;
  isAutoSelected?: boolean | null;
  status?: string | null;
  mealSelections?: MealSelection[] | null;
  summary?: {
    totalDays?: number | null;
    selectedDays?: number | null;
    remainingDays?: number | null;
    canSelectMenu?: boolean | null;
  } | null;
};

export type DashboardDelivery = {
  id?: string;
  deliveryDate?: string | null;
  status?: BackendDeliveryStatus | string | null;
  mealType?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  address?: {
    label?: string | null;
    street?: string | null;
    city?: string | null;
    province?: string | null;
    recipientName?: string | null;
  } | null;
  weeklyBox?: {
    mealSelections?: Array<{
      dayOfWeek?: string | null;
      mealType?: string | null;
      recipe?: {
        id?: string;
        name?: string | null;
        calories?: number | null;
        imageUrl?: string | null;
      } | null;
    }> | null;
  } | null;
};

export type DashboardWeeklyMenuRecipe = {
  id: string;
  name: string;
  description?: string | null;
  calories?: number | null;
  protein?: number | null;
  imageUrl?: string | null;
  ingredients?: Array<{
    quantity: number;
    unit: string;
    ingredient: { name: string; isAllergen?: boolean };
  }> | null;
};

type DashboardWeeklyMenu = {
  weekStartDate: string;
  recipe: DashboardWeeklyMenuRecipe | null;
};

export type DashboardPayload = {
  user?: DashboardUser | null;
  subscription?: DashboardSubscription | null;
  currentWeeklyBox?: DashboardWeeklyBox | null;
  nextWeeklyBox?: DashboardWeeklyBox | null;
  futureWeeklyBox?: DashboardWeeklyBox | null;
  upcomingWeeklyMenus?: DashboardWeeklyMenu[] | null;
  todayDelivery?: DashboardDelivery | null;
  recentDeliveries?: DashboardDelivery[] | null;
};

export type DashboardApiResponse = {
  status?: string;
  data?: DashboardPayload | null;
  message?: string;
  error?: string;
};

export type MealEntry = {
  name: string;
  serving: number;
  calories: number | null;
  ingredients?: Array<{ name: string; quantity: number; unit: string }>;
  imageUrl?: string | null;
};

type CurrentWeekItem = {
  day: string;
  dayKey: string;
  lunch: MealEntry[];
  dinner: MealEntry[];
  status: DeliveryStatus;
  statusLabel: string;
};

export type QuickAction = {
  title: string;
  description: string;
  href: string;
  icon: "history" | "address" | "payment";
  tone: "green" | "teal" | "red";
};

export type DashboardViewModel = {
  subscription: {
    label: string;
    plan: string;
    servings: string;
    status: string;
    nextBilling: string;
    isEmpty: boolean;
  };
  todayMenu: {
    recipeName: string | null;
    calories: number | null;
    protein: number | null;
    deliveryStatus: DeliveryStatus;
    deliveryStatusLabel: string;
    hasMenu: boolean;
  };
  currentWeek: {
    title: string;
    dateRange: string;
    items: CurrentWeekItem[];
    emptyMessage: string | null;
    trackingEnabled: boolean;
    todayDeliveryMessage: string;
  };
  nextWeek: {
    title: string;
    dateRange: string;
    heading: string;
    deadline: string;
    selectedMenu: string;
    reminder: string;
    timeLeft: string;
    canSelectMenu: boolean;
    unavailableMessage: string | null;
    items: CurrentWeekItem[];
    catalogRecipes: DashboardWeeklyMenuRecipe[];
    catalogDateRange: string;
  };
  quickActions: QuickAction[];
  recentDeliveries?: DashboardDelivery[] | null;
};
