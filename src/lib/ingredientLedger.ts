import { randomUUID } from 'crypto';

/** Random part of a ledger code. `IngredientLedger.code` is @unique, and 4 random digits collided. */
export function ledgerSuffix() {
  return randomUUID().slice(0, 8).toUpperCase();
}

export type LedgerReference = 'IN' | 'OUT' | 'IMPORT';

/** Codes for an admin stock change: `#BB-<year>-XXXXXXXX` and `TIK/<IN|OUT|IMPORT>/XXXXXXXX`. */
export function adminLedgerCodes(reference: LedgerReference, suffix = ledgerSuffix()) {
  return {
    code: `#BB-${new Date().getFullYear()}-${suffix}`,
    referenceCode: `TIK/${reference}/${suffix}`,
  };
}

/** IN for stock added (or unchanged), OUT for stock removed. */
export function stockReference(deltaKg: number): 'IN' | 'OUT' {
  return deltaKg >= 0 ? 'IN' : 'OUT';
}

/** Stock added is booked as COMPLETED; stock taken out is SIAP_PAKAI (ready to use). */
export function stockLedgerStatus(deltaKg: number) {
  return deltaKg >= 0 ? ('COMPLETED' as const) : ('SIAP_PAKAI' as const);
}

/** Ledger note for a manual stock adjustment, with the admin's reason category and notes. */
export function formatAdjustStockNote(deltaKg: number, reasonCategory?: string, customNotes?: string) {
  const reasonPrefix = reasonCategory ? `[${reasonCategory}] ` : '';
  const notes = customNotes?.trim();
  if (notes) return `${reasonPrefix}${notes}`;
  if (reasonCategory) {
    return `${reasonPrefix}${deltaKg > 0 ? 'Penambahan stok' : 'Pengurangan stok'} (${deltaKg > 0 ? '+' : ''}${deltaKg.toFixed(2)} kg)`;
  }
  return deltaKg > 0
    ? `Penambahan stok presisi oleh Admin (+${deltaKg.toFixed(2)} kg)`
    : `Pengurangan stok presisi oleh Admin (${deltaKg.toFixed(2)} kg)`;
}
