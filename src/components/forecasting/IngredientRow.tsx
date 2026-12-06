import { useState, useEffect } from 'react';
import { ConfidenceBadge } from './ConfidenceBadge';
import { MapPin, PackageCheck } from 'lucide-react';
import styles from '../operations/role-portal-screen.module.css';
import type { ForecastPurchaseOrder } from './types';
import { formatRupiah } from '@/lib/format';

export function IngredientRow({
  item,
  onConfirm,
  onOpenFulfill,
}: {
  item: ForecastPurchaseOrder;
  onConfirm: (poId: string, orderedQtyKg: number) => Promise<void>;
  onOpenFulfill?: (item: ForecastPurchaseOrder) => void;
}) {
  const isFulfilled = item.status === 'FULFILLED';
  const isConfirmed = item.status === 'CONFIRMED';
  const isLocked = isConfirmed || isFulfilled;
  const currentStock = Number(item.currentStockKg ?? item.ingredient?.stockKg ?? 0);
  const grossDemand = Number(item.grossForecastKg ?? item.forecastedQtyKg ?? 0);
  const [qty, setQty] = useState(String(item.orderedQtyKg));
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setQty(String(item.orderedQtyKg));
  }, [item.orderedQtyKg]);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    await onConfirm(item.id, Number(qty));
    setIsSubmitting(false);
  };

  const supplierName = item.ingredient?.supplierName && item.ingredient.supplierName !== '-'
    ? item.ingredient.supplierName
    : item.farmer?.name && !item.farmer.name.startsWith('Jawa') && !item.farmer.name.startsWith('Wilayah')
    ? item.farmer.name
    : 'Mitra Petani';

  const originLocation = item.ingredient?.origin && item.ingredient.origin !== '-'
    ? item.ingredient.origin
    : item.farmer?.region || '-';

  return (
    <tr>
      <td>
        <span className={styles.tableKey}>{item.ingredient?.name || 'Bahan Baku'}</span>
        <span className={styles.cellSub}>Stok gudang {currentStock.toFixed(1)} kg</span>
      </td>
      <td>
        <span style={{ fontWeight: 600, color: '#334155', display: 'block', fontSize: '0.84rem' }}>{supplierName}</span>
        <span className={styles.cellSub} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <MapPin size={12} aria-hidden="true" />
          {originLocation}
        </span>
      </td>
      <td className={`${styles.alignRight} ${styles.nowrap}`}>{grossDemand.toFixed(1)} kg</td>
      <td className={`${styles.alignRight} ${styles.nowrap} ${styles.tableKey}`}>{Number(item.forecastedQtyKg).toFixed(1)} kg</td>
      <td><ConfidenceBadge score={item.confidenceScore ?? 0} /></td>
      <td className={`${styles.alignRight} ${styles.nowrap}`}>{formatRupiah(item.pricePerKg)}</td>
      <td className={`${styles.alignRight} ${styles.nowrap} ${styles.tableKey}`}>
        {formatRupiah(item.pricePerKg * (isLocked ? item.orderedQtyKg : Number(qty)))}
      </td>
      <td>
        {isFulfilled ? (
          <span className={`${styles.tag} ${styles.tagGreen}`}>Panen diterima</span>
        ) : isConfirmed ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span className={`${styles.tag} ${styles.tagBlue}`}>{Number(item.orderedQtyKg).toFixed(1)} kg dipesan</span>
            <button type="button" className={styles.tabButton} onClick={() => onOpenFulfill?.(item)}>
              <PackageCheck aria-hidden="true" />
              Terima panen
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'nowrap' }}>
            <input
              className={`${styles.input} ${styles.qtyInput}`}
              type="number"
              step="0.1"
              min="0"
              aria-label={`Jumlah pesan ${item.ingredient.name} (kg)`}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              disabled={isSubmitting}
            />
            <button type="button" className={styles.tabButton} onClick={handleConfirm} disabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan...' : 'Konfirmasi'}
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}
