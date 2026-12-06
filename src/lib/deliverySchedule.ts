import { addDays, atJakartaTime, DAYS_OF_WEEK, type DayKey } from './week';

export type MealSlot = 'LUNCH' | 'DINNER';

/** Lunch arrives 11:30, dinner 17:30, Jakarta time. */
export const SLOT_TIME: Record<MealSlot, { hours: number; minutes: number }> = {
  LUNCH: { hours: 11, minutes: 30 },
  DINNER: { hours: 17, minutes: 30 },
};

/** When a meal of a weekly box is delivered: its day of that week (Monday first) at the slot time. */
export function deliveryDateFor(weekStartDate: Date, dayOfWeek: DayKey, mealType: MealSlot) {
  const { hours, minutes } = SLOT_TIME[mealType];
  return atJakartaTime(addDays(weekStartDate, DAYS_OF_WEEK.indexOf(dayOfWeek)), hours, minutes);
}

/**
 * Address for each day and meal: the customer's AddressSchedule entry for that slot (multi-address
 * scheduling), otherwise the default address.
 */
export function createAddressResolver(
  schedules: { dayOfWeek: string; mealType: string; addressId: string }[],
  defaultAddressId: string,
) {
  const scheduled = new Map(schedules.map((s) => [`${s.dayOfWeek}:${s.mealType}`, s.addressId]));
  return (dayOfWeek: string, mealType: string) => scheduled.get(`${dayOfWeek}:${mealType}`) ?? defaultAddressId;
}
