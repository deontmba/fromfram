/**
 * WHITE BOX TEST: Multi-Address Scheduling & Meal Selection Business Logic
 * Menguji kalkulasi rute pengiriman harian dan kuota porsi pesanan
 */

describe('White Box: Multi-Address & Meal Selection Logic', () => {
  describe('1. Multi-Address Delivery Resolver per Day', () => {
    type DaySchedule = 'SENIN' | 'SELASA' | 'RABU' | 'KAMIS' | 'JUMAT' | 'SABTU' | 'MINGGU';

    function resolveDeliveryAddress(
      day: DaySchedule,
      weekdayAddressId: string,
      weekendAddressId: string
    ) {
      const isWeekend = day === 'SABTU' || day === 'MINGGU';
      return isWeekend ? weekendAddressId : weekdayAddressId;
    }

    it('mengarahkan pengiriman hari kerja (Senin - Jumat) ke alamat kantor', () => {
      const officeAddr = 'addr_office_123';
      const homeAddr = 'addr_home_456';

      expect(resolveDeliveryAddress('SENIN', officeAddr, homeAddr)).toBe(officeAddr);
      expect(resolveDeliveryAddress('RABU', officeAddr, homeAddr)).toBe(officeAddr);
      expect(resolveDeliveryAddress('JUMAT', officeAddr, homeAddr)).toBe(officeAddr);
    });

    it('mengarahkan pengiriman akhir pekan (Sabtu - Minggu) ke alamat rumah', () => {
      const officeAddr = 'addr_office_123';
      const homeAddr = 'addr_home_456';

      expect(resolveDeliveryAddress('SABTU', officeAddr, homeAddr)).toBe(homeAddr);
      expect(resolveDeliveryAddress('MINGGU', officeAddr, homeAddr)).toBe(homeAddr);
    });
  });

  describe('2. Meal Selection Serving Quota Validator', () => {
    function validateMealSelectionQuota(
      maxServingsPerMeal: number,
      selectedCount: number
    ) {
      if (selectedCount > maxServingsPerMeal) {
        return { valid: false, error: 'Pilihan melebihi kuota paket langganan' };
      }
      if (selectedCount < maxServingsPerMeal) {
        return { valid: false, error: 'Pilihan porsi belum lengkap' };
      }
      return { valid: true, error: null };
    }

    it('valid jika jumlah menu yang dipilih tepat sesuai kuota paket', () => {
      const res = validateMealSelectionQuota(2, 2);
      expect(res.valid).toBe(true);
      expect(res.error).toBeNull();
    });

    it('menolak jika pilihan menu melebihi kuota langganan (over-selection)', () => {
      const res = validateMealSelectionQuota(2, 3);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('melebihi kuota');
    });

    it('menandai belum lengkap jika pilihan porsi masih kurang', () => {
      const res = validateMealSelectionQuota(3, 1);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('belum lengkap');
    });
  });
});
