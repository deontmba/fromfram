import type {
  DayOfWeek,
  DeliveryStatus,
  DashboardWeeklyBox,
  DashboardDelivery,
  DashboardWeeklyMenuRecipe,
  DashboardPayload,
  DashboardApiResponse,
  MealEntry,
  QuickAction,
  DashboardViewModel,
} from "./dashboard-types";

const DASHBOARD_PATH = "/api/dashboard";
export const EMPTY_LABEL = "Belum tersedia";

const daysOfWeek: Array<{ key: DayOfWeek; label: string }> = [
  { key: "SENIN", label: "Senin" },
  { key: "SELASA", label: "Selasa" },
  { key: "RABU", label: "Rabu" },
  { key: "KAMIS", label: "Kamis" },
  { key: "JUMAT", label: "Jumat" },
  { key: "SABTU", label: "Sabtu" },
  { key: "MINGGU", label: "Minggu" },
];

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const trimmedValue = value.trim();

    if (trimmedValue) {
      return trimmedValue;
    }
  }

  return null;
}

function pickNumber(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }

  return null;
}

function parseDate(value: unknown) {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const dateValue = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(dateValue.getTime())) {
    return null;
  }

  return dateValue;
}

export function formatDateLabel(value: unknown, fallback = EMPTY_LABEL) {
  const dateValue = parseDate(value);

  if (!dateValue) {
    return fallback;
  }

  return dateFormatter.format(dateValue);
}

function formatDateRange(startValue: unknown, endValue: unknown) {
  const startLabel = formatDateLabel(startValue);
  const endLabel = formatDateLabel(endValue);

  if (startLabel === EMPTY_LABEL && endLabel === EMPTY_LABEL) {
    return EMPTY_LABEL;
  }

  return `${startLabel} - ${endLabel}`;
}

function toDateKey(value: unknown) {
  const dateValue = parseDate(value);

  if (!dateValue) {
    return null;
  }

  return dateValue.toISOString().slice(0, 10);
}

function addDays(dateValue: Date, days: number) {
  const nextDate = new Date(dateValue);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function normalizeDayOfWeek(value: unknown): DayOfWeek | null {
  const normalizedValue = pickString(value)?.toUpperCase();

  if (!normalizedValue) {
    return null;
  }

  return daysOfWeek.some((day) => day.key === normalizedValue)
    ? (normalizedValue as DayOfWeek)
    : null;
}

function getPlanLabel(value: unknown) {
  const normalizedValue = pickString(value)?.toUpperCase();

  if (normalizedValue === "MINGGUAN") {
    return "Paket Mingguan";
  }

  if (normalizedValue === "BULANAN") {
    return "Paket Bulanan";
  }

  if (normalizedValue === "TAHUNAN") {
    return "Paket Tahunan";
  }

  return EMPTY_LABEL;
}

function mapDeliveryStatus(value: unknown): { status: DeliveryStatus; label: string } {
  const normalizedValue = pickString(value)?.toUpperCase();

  if (normalizedValue === "PREPARING") {
    return { status: "ready", label: "Disiapkan" };
  }

  if (normalizedValue === "SHIPPED") {
    return { status: "shipping", label: "Dikirim" };
  }

  if (normalizedValue === "DELIVERED") {
    return { status: "delivered", label: "Terkirim" };
  }

  return { status: "unknown", label: EMPTY_LABEL };
}

function getTimeLeftLabel(value: unknown) {
  const deadline = parseDate(value);

  if (!deadline) {
    return EMPTY_LABEL;
  }

  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();

  if (diffMs <= 0) {
    return "Deadline sudah lewat";
  }

  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 1) {
    return "hari ini";
  }

  return `${diffDays} hari lagi`;
}

function getDeliveryStatusByDate(
  todayDelivery: DashboardDelivery | null | undefined,
  recentDeliveries: DashboardDelivery[],
) {
  const statusByDate = new Map<string, unknown>();

  for (const delivery of recentDeliveries) {
    const dateKey = toDateKey(delivery.deliveryDate);

    if (dateKey) {
      statusByDate.set(dateKey, delivery.status);
    }
  }

  const todayDateKey = toDateKey(todayDelivery?.deliveryDate);

  if (todayDateKey) {
    statusByDate.set(todayDateKey, todayDelivery?.status);
  }

  return statusByDate;
}

function getTodayDayOfWeek(): DayOfWeek {
  const days: DayOfWeek[] = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];
  return days[new Date().getDay()];
}

function buildTodayMenu(
  weeklyBox: DashboardWeeklyBox | null | undefined,
  todayDelivery: DashboardDelivery | null | undefined,
): DashboardViewModel["todayMenu"] {
  const todayDay = getTodayDayOfWeek();
  const mealSelections = Array.isArray(weeklyBox?.mealSelections) ? weeklyBox!.mealSelections : [];
  const todaySelection = mealSelections.find(
    (s) => normalizeDayOfWeek(s.dayOfWeek) === todayDay,
  );

  const { status, label } = mapDeliveryStatus(todayDelivery?.status);

  return {
    recipeName: pickString(todaySelection?.recipe?.name),
    calories: pickNumber(todaySelection?.recipe?.calories),
    protein: pickNumber(todaySelection?.recipe?.protein),
    deliveryStatus: status,
    deliveryStatusLabel: label,
    hasMenu: !!todaySelection?.recipe?.name,
  };
}

function buildCurrentWeekItems(
  weeklyBox: DashboardWeeklyBox,
  todayDelivery: DashboardDelivery | null | undefined,
  recentDeliveries: DashboardDelivery[],
) {
  // Group by day+mealType → array of MealEntry (multiple recipes per slot)
  const selectionsByDayMeal = new Map<string, MealEntry[]>();
  const mealSelections = Array.isArray(weeklyBox.mealSelections) ? weeklyBox.mealSelections : [];
  const statusByDate = getDeliveryStatusByDate(todayDelivery, recentDeliveries);
  const weekStartDate = parseDate(weeklyBox.weekStartDate);

  for (const selection of mealSelections) {
    const day = normalizeDayOfWeek(selection.dayOfWeek);
    const mealType = pickString(selection.mealType)?.toUpperCase();

    if (day && mealType && selection.recipe?.name) {
      const key = `${day}:${mealType}`;
      const existing = selectionsByDayMeal.get(key) ?? [];
      const ingredients = Array.isArray(selection.recipe.ingredients)
        ? selection.recipe.ingredients.map(ing => ({
            name: ing.ingredient?.name ?? '',
            quantity: typeof ing.quantity === "number" ? ing.quantity : 0,
            unit: typeof ing.unit === "string" ? ing.unit : '',
          }))
        : undefined;

      existing.push({
        name: selection.recipe.name,
        serving: typeof selection.serving === "number" ? selection.serving : 1,
        calories: pickNumber(selection.recipe.calories),
        ingredients,
        imageUrl: pickString(selection.recipe.imageUrl),
      });
      selectionsByDayMeal.set(key, existing);
    }
  }

  return daysOfWeek.map((day, index) => {
    const lunch = selectionsByDayMeal.get(`${day.key}:LUNCH`) ?? [];
    const dinner = selectionsByDayMeal.get(`${day.key}:DINNER`) ?? [];
    const dayDate = weekStartDate ? addDays(weekStartDate, index) : null;
    const deliveryStatus = dayDate ? statusByDate.get(toDateKey(dayDate) ?? "") : null;
    const mappedStatus = mapDeliveryStatus(deliveryStatus);

    return {
      day: day.label,
      dayKey: day.key,
      lunch,
      dinner,
      status: mappedStatus.status,
      statusLabel: mappedStatus.label,
    };
  });
}

function buildQuickActions(recentDeliveries: DashboardDelivery[]): QuickAction[] {
  return [
    {
      title: "Riwayat Pesanan",
      description:
        recentDeliveries.length > 0
          ? `${recentDeliveries.length} pesanan terakhir`
          : "Belum ada riwayat pesanan",
      href: "/dashboard/payment-history",
      icon: "history",
      tone: "green",
    },
    {
      title: "Alamat Pengiriman",
      description: "Kelola alamat Anda",
      href: "/profile/address",
      icon: "address",
      tone: "teal",
    },
    {
      title: "Riwayat Pembayaran",
      description: "Lihat semua pembayaran",
      href: "/dashboard/payment-history",
      icon: "payment",
      tone: "red",
    },
  ];
}

function mapDashboardPayloadToViewModel(payload: DashboardPayload): DashboardViewModel {
  const subscription = payload.subscription ?? null;
  const currentWeeklyBox = payload.currentWeeklyBox ?? null;
  const nextWeeklyBox = payload.nextWeeklyBox ?? null;
  const todayDelivery = payload.todayDelivery ?? null;
  const recentDeliveries = Array.isArray(payload.recentDeliveries)
    ? payload.recentDeliveries
    : [];
  
  const nextSelectedDays = pickNumber(nextWeeklyBox?.summary?.selectedDays) ?? 0;
  const nextTotalDays = pickNumber(nextWeeklyBox?.summary?.totalDays) ?? daysOfWeek.length;
  const canSelectMenu = nextWeeklyBox?.summary?.canSelectMenu === true;
  const nextWeeklyBoxStatus = pickString(nextWeeklyBox?.status)?.toUpperCase() ?? null;
  const isLockedNextWeeklyBox = nextWeeklyBoxStatus === "LOCKED";
  const isFinalizedNextWeeklyBox = isLockedNextWeeklyBox || nextWeeklyBoxStatus === "COMPLETED";

  // Check if next week selection is completely selected/completed/finalized
  const isNextFinished = (nextSelectedDays >= nextTotalDays) || isFinalizedNextWeeklyBox;

  // Keep displayBox ALWAYS as nextWeeklyBox so that the top section (deadline, status, button) stays focused on next week (May 25)!
  const displayBox = nextWeeklyBox;
  const isDisplayingFutureWeek = false;

  // Find what week the catalogue should display
  let catalogStartDate: string | null = null;
  let catalogEndDate: string | null = null;

  if (nextWeeklyBox && nextWeeklyBox.weekStartDate && nextWeeklyBox.weekEndDate) {
    if (isNextFinished) {
      // If next week is finished, catalog shows future week (June 1)
      const nextStart = new Date(nextWeeklyBox.weekStartDate);
      const nextEnd = new Date(nextWeeklyBox.weekEndDate);

      const futureStart = new Date(nextStart);
      futureStart.setDate(futureStart.getDate() + 7);

      const futureEnd = new Date(nextEnd);
      futureEnd.setDate(futureEnd.getDate() + 7);

      catalogStartDate = futureStart.toISOString();
      catalogEndDate = futureEnd.toISOString();
    } else {
      // If next week is not finished, catalog shows next week (May 25)
      catalogStartDate = nextWeeklyBox.weekStartDate;
      catalogEndDate = nextWeeklyBox.weekEndDate;
    }
  }

  const displaySelectedDays = pickNumber(displayBox?.summary?.selectedDays) ?? 0;
  const displayTotalDays = pickNumber(displayBox?.summary?.totalDays) ?? daysOfWeek.length;
  const displayCanSelectMenu = displayBox?.summary?.canSelectMenu === true;
  const displayBoxStatus = pickString(displayBox?.status)?.toUpperCase() ?? null;
  const isLockedDisplayBox = displayBoxStatus === "LOCKED" || displayBoxStatus === "COMPLETED";

  const accordionBox = currentWeeklyBox ?? nextWeeklyBox;
  const isAccordionNextWeek = !currentWeeklyBox && !!nextWeeklyBox;

  return {
    subscription: subscription
      ? {
        label: "Langganan",
        plan: getPlanLabel(subscription.planType),
        servings:
          typeof subscription.servings === "number" && Number.isFinite(subscription.servings)
            ? `${subscription.servings} orang`
            : EMPTY_LABEL,
        status: (() => {
          const raw = pickString(subscription.status)?.toUpperCase();
          const labels: Record<string, string> = {
            ACTIVE: "Aktif",
            PAUSED: "Dijeda",
            CANCELLED: "Dibatalkan",
            UNPAID: "Menunggu pembayaran",
          };
          return raw ? labels[raw] ?? raw : EMPTY_LABEL;
        })(),
        nextBilling: (() => {
          if (!subscription.startDate || !subscription.planType) return EMPTY_LABEL;
          const start = new Date(subscription.startDate);
          if (Number.isNaN(start.getTime())) return EMPTY_LABEL;
          
          const day = start.getDay();
          const diffToNextMonday = day === 1 ? 0 : (8 - day) % 7;
          const firstMonday = new Date(start);
          firstMonday.setDate(start.getDate() + diffToNextMonday);
          firstMonday.setHours(0, 0, 0, 0);
          
          let weeksCount = 4;
          const planLower = subscription.planType.toLowerCase();
          if (planLower.includes("minggu") || planLower.includes("weekly")) {
            weeksCount = 1;
          } else if (planLower.includes("tahun") || planLower.includes("yearly")) {
            weeksCount = 52;
          }
          
          const nextBillingDate = new Date(firstMonday);
          nextBillingDate.setDate(firstMonday.getDate() + (weeksCount * 7) - 1);
          
          return new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }).format(nextBillingDate);
        })(),
        isEmpty: false,
      }
      : {
          label: "Langganan",
          plan: "Kamu belum berlangganan",
          servings: EMPTY_LABEL,
          status: EMPTY_LABEL,
          nextBilling: EMPTY_LABEL,
          isEmpty: true,
        },
    todayMenu: buildTodayMenu(currentWeeklyBox, todayDelivery),
    currentWeek: accordionBox
      ? {
          title: isAccordionNextWeek ? "Minggu Depan" : "Minggu Ini",
          dateRange: formatDateRange(accordionBox.weekStartDate, accordionBox.weekEndDate),
          items: buildCurrentWeekItems(accordionBox, todayDelivery, recentDeliveries),
          emptyMessage: null,
          trackingEnabled: Boolean(todayDelivery?.id || accordionBox.id),
          todayDeliveryMessage: todayDelivery
            ? `Pengiriman hari ini: ${mapDeliveryStatus(todayDelivery.status).label}`
            : "Belum ada pengiriman hari ini",
        }
      : {
          title: "Minggu Ini",
          dateRange: EMPTY_LABEL,
          items: [],
          emptyMessage: "Menu minggu ini belum tersedia",
          trackingEnabled: false,
          todayDeliveryMessage: "Belum ada pengiriman hari ini",
        },
    nextWeek: displayBox
      ? {
          title: "Pilihan Menu",
          dateRange: formatDateRange(displayBox.weekStartDate, displayBox.weekEndDate),
          heading: isDisplayingFutureWeek
            ? (displayCanSelectMenu ? "Pilih Menu Sekarang" : isLockedDisplayBox ? "Menu sudah dikunci" : "Menu belum bisa dipilih")
            : (canSelectMenu ? "Pilih Menu Sekarang" : isFinalizedNextWeeklyBox ? "Menu sudah dikunci" : "Menu belum bisa dipilih"),
          deadline: formatDateLabel(displayBox.selectionDeadline),
          selectedMenu: `${displaySelectedDays}/${displayTotalDays} hari`,
          reminder: isDisplayingFutureWeek
            ? "Pilihan menu Anda untuk minggu depan sudah lengkap! Yuk pilih menu untuk minggu berikutnya."
            : (displayCanSelectMenu
              ? "Jika tidak memilih sebelum deadline, sistem akan otomatis memilihkan menu."
              : isLockedDisplayBox
                ? "Pilihan menu sudah final setelah pembayaran dan tidak bisa diubah lagi."
                : "Menu minggu ini / minggu depan belum tersedia untuk dipilih."),
          timeLeft: getTimeLeftLabel(displayBox.selectionDeadline),
          canSelectMenu: displayCanSelectMenu,
          unavailableMessage: displayCanSelectMenu
            ? null
            : isLockedDisplayBox
              ? null
              : "Pilih Menu Sekarang belum tersedia",
          items: buildCurrentWeekItems(displayBox, null, []),
          catalogRecipes: (payload.upcomingWeeklyMenus || [])
            .filter(wm => wm.weekStartDate && catalogStartDate && new Date(wm.weekStartDate).toDateString() === new Date(catalogStartDate).toDateString())
            .map(wm => wm.recipe)
            .filter((r): r is DashboardWeeklyMenuRecipe => r !== null && typeof r === 'object'),
          catalogDateRange: catalogStartDate && catalogEndDate
            ? formatDateRange(catalogStartDate, catalogEndDate)
            : EMPTY_LABEL,
        }
      : {
        title: "Pilihan Menu",
        dateRange: EMPTY_LABEL,
        heading: "Menu minggu depan belum tersedia",
        deadline: EMPTY_LABEL,
        selectedMenu: EMPTY_LABEL,
        reminder: "Menu minggu ini / minggu depan belum tersedia.",
        timeLeft: EMPTY_LABEL,
        canSelectMenu: false,
        unavailableMessage: "Pilih Menu Sekarang belum tersedia",
        items: [],
        catalogRecipes: [],
        catalogDateRange: EMPTY_LABEL,
      },
    quickActions: buildQuickActions(recentDeliveries),
    recentDeliveries,
  };
}

function getErrorMessage(payload: unknown, fallbackMessage: string) {
  if (!isRecord(payload)) {
    return fallbackMessage;
  }

  return pickString(payload.error, payload.message) ?? fallbackMessage;
}

export async function fetchDashboard(signal?: AbortSignal) {
  const response = await fetch(DASHBOARD_PATH, {
    cache: "no-store",
    signal,
  });
  const payload = (await response.json().catch(() => null)) as DashboardApiResponse | null;

  if (!response.ok) {
    throw new Error(getErrorMessage(payload, `Gagal memuat dashboard (${response.status}).`));
  }

  return mapDashboardPayloadToViewModel(payload?.data ?? {});
}
