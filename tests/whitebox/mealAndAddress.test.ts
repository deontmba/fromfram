/**
 * WHITE BOX TEST: Multi-Address Scheduling & Meal Selection
 * Tests the real helpers that lockCurrentWeeklyBox and saveWeeklyMenuSelections use
 * (src/lib/deliverySchedule.ts, src/lib/mealSelection.ts), branch by branch.
 */
import { createAddressResolver, deliveryDateFor } from '@/lib/deliverySchedule';
import { distinctSlots, findUnavailableRecipe, type MealSelectionInput } from '@/lib/mealSelection';

// Monday 2026-11-16 00:00 WIB, stored as 2026-11-15 17:00 UTC.
const WEEK_START = new Date('2026-11-15T17:00:00.000Z');

describe('White Box: Multi-Address & Meal Selection Logic', () => {
  describe('1. Address per day and meal (AddressSchedule, default fallback)', () => {
    const schedules = [
      { dayOfWeek: 'SENIN', mealType: 'LUNCH', addressId: 'addr_office' },
      { dayOfWeek: 'SABTU', mealType: 'DINNER', addressId: 'addr_parents' },
    ];
    const addressFor = createAddressResolver(schedules, 'addr_home');

    it('uses the scheduled address for a slot that has one', () => {
      expect(addressFor('SENIN', 'LUNCH')).toBe('addr_office');
      expect(addressFor('SABTU', 'DINNER')).toBe('addr_parents');
    });

    it('matches day and meal together: the other meal of a scheduled day gets the default', () => {
      expect(addressFor('SENIN', 'DINNER')).toBe('addr_home');
      expect(addressFor('SABTU', 'LUNCH')).toBe('addr_home');
    });

    it('falls back to the default address for an unscheduled day', () => {
      expect(addressFor('RABU', 'LUNCH')).toBe('addr_home');
    });

    it('uses the default everywhere when the customer has no schedule', () => {
      const noSchedule = createAddressResolver([], 'addr_home');
      expect(noSchedule('MINGGU', 'DINNER')).toBe('addr_home');
    });
  });

  describe('2. Delivery time per slot (Jakarta time)', () => {
    it('delivers Monday lunch at 11:30 WIB (04:30 UTC)', () => {
      expect(deliveryDateFor(WEEK_START, 'SENIN', 'LUNCH').toISOString()).toBe('2026-11-16T04:30:00.000Z');
    });

    it('delivers dinner at 17:30 WIB (10:30 UTC)', () => {
      expect(deliveryDateFor(WEEK_START, 'SENIN', 'DINNER').toISOString()).toBe('2026-11-16T10:30:00.000Z');
    });

    it('counts days from Monday: Sunday is the last day of the same week', () => {
      expect(deliveryDateFor(WEEK_START, 'MINGGU', 'LUNCH').toISOString()).toBe('2026-11-22T04:30:00.000Z');
    });
  });

  describe('3. Meal selection against the weekly menu', () => {
    const menu = new Set(['r1', 'r2', 'r3']);
    const pick = (day: MealSelectionInput['day'], mealType: MealSelectionInput['mealType'], recipeId: string) => ({ day, mealType, recipeId });

    it('accepts a save when every recipe is on the menu', () => {
      expect(findUnavailableRecipe([pick('SENIN', 'LUNCH', 'r1'), pick('SENIN', 'DINNER', 'r2')], menu)).toBeNull();
    });

    it('reports the first recipe that is not on the menu', () => {
      const selections = [pick('SENIN', 'LUNCH', 'r1'), pick('SELASA', 'LUNCH', 'r9'), pick('RABU', 'LUNCH', 'r8')];
      expect(findUnavailableRecipe(selections, menu)).toBe('r9');
    });

    it('collapses several recipes of one slot into one slot to replace', () => {
      const slots = distinctSlots([
        pick('SENIN', 'LUNCH', 'r1'),
        pick('SENIN', 'LUNCH', 'r2'),
        pick('SENIN', 'DINNER', 'r3'),
      ]);
      expect(slots).toEqual([
        { day: 'SENIN', mealType: 'LUNCH' },
        { day: 'SENIN', mealType: 'DINNER' },
      ]);
    });

    it('keeps the same meal on different days as separate slots', () => {
      expect(distinctSlots([pick('SENIN', 'LUNCH', 'r1'), pick('SELASA', 'LUNCH', 'r1')])).toHaveLength(2);
    });
  });
});
