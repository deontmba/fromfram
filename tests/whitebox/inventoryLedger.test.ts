/**
 * WHITE BOX TEST: Stock Adjustment, Reason Notes, and Ledger Immutability
 * Menguji logika perangkai alasan mutasi stok dan proteksi stok minus
 */

import { adminLedgerCodes, formatAdjustStockNote, stockReference } from '@/lib/ingredientLedger';

describe('White Box: Stock Adjustment & Mutation Ledger Logic', () => {
  // Real formatter used by the adjust-stock route.
  const formatLedgerNote = formatAdjustStockNote;

  describe('1. Alasan Mutasi & Notes Formatting', () => {
    it('memformat catatan dengan prefix kategori alasan jika admin memilih alasan rusak/busuk', () => {
      const note = formatLedgerNote(-2.5, 'Bahan Rusak / Busuk', 'Ditemukan berjamur di chiller');
      expect(note).toBe('[Bahan Rusak / Busuk] Ditemukan berjamur di chiller');
    });

    it('membuat ringkasan otomatis jika kategori dipilih tanpa catatan kustom', () => {
      const note = formatLedgerNote(-1.2, 'Kedaluwarsa (Expired)');
      expect(note).toBe('[Kedaluwarsa (Expired)] Pengurangan stok (-1.20 kg)');
    });

    it('mendukung pencatatan penambahan stok darurat / pembelian langsung', () => {
      const note = formatLedgerNote(5.0, 'Pembelian Langsung / Darurat', 'Beli tambahan di pasar lokal');
      expect(note).toBe('[Pembelian Langsung / Darurat] Beli tambahan di pasar lokal');
    });

    it('memiliki fallback catatan default jika kategori dan catatan kustom kosong', () => {
      const note = formatLedgerNote(-0.75);
      expect(note).toBe('Pengurangan stok presisi oleh Admin (-0.75 kg)');
    });
  });

  describe('2. Atomic Stock Adjustment Condition Guard', () => {
    function simulateAtomicDecrement(currentStock: number, deltaKg: number) {
      // Prisma condition: stockKg: { gte: Math.max(0, -deltaKg) }
      const requiredMinimum = Math.max(0, -deltaKg);
      if (currentStock < requiredMinimum) {
        return { success: false, error: `Stok tidak cukup. Stok saat ini: ${currentStock.toFixed(2)} kg.` };
      }
      return { success: true, newStock: currentStock + deltaKg };
    }

    it('berhasil mengurangi stok jika stok mencukupi', () => {
      const res = simulateAtomicDecrement(10.0, -3.5);
      expect(res.success).toBe(true);
      expect(res.newStock).toBe(6.5);
    });

    it('menolak pengurangan jika delta lebih besar dari stok saat ini (mencegah stok negatif)', () => {
      const res = simulateAtomicDecrement(2.0, -5.0);
      expect(res.success).toBe(false);
      expect(res.error).toContain('Stok tidak cukup');
    });

    it('mengizinkan penambahan stok positif tanpa batasan stok saat ini', () => {
      const res = simulateAtomicDecrement(0.0, 15.0);
      expect(res.success).toBe(true);
      expect(res.newStock).toBe(15.0);
    });
  });

  describe('3. Ledger Audit Trail Code Generator', () => {
    // Real code builder used by every admin stock route.
    function generateLedgerRefCode(deltaKg: number, randomSuffix: string) {
      return adminLedgerCodes(stockReference(deltaKg), randomSuffix).referenceCode;
    }

    it('memberikan kode referensi TIK/IN untuk penambahan stok', () => {
      const code = generateLedgerRefCode(4.0, 'A1B2C3D4');
      expect(code).toBe('TIK/IN/A1B2C3D4');
    });

    it('memberikan kode referensi TIK/OUT untuk pengurangan stok', () => {
      const code = generateLedgerRefCode(-2.0, 'E5F6G7H8');
      expect(code).toBe('TIK/OUT/E5F6G7H8');
    });
  });
});
