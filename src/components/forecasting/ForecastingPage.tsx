import { useState, useEffect, useCallback, useRef } from 'react';
import { BrainCircuit, ChevronsDownUp, ChevronsUpDown, LoaderCircle } from 'lucide-react';
import { ForecastHeader } from './ForecastHeader';
import { SummaryCards } from './SummaryCards';
import { FarmerGroup } from './FarmerGroup';
import { FulfillModal } from './FulfillModal';
import styles from '../operations/role-portal-screen.module.css';
import { errorMessage } from '@/lib/errors';
import type { ForecastPurchaseOrder, ForecastRegionGroup } from './types';

export function ForecastingPage() {
  const getMonday = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.setDate(diff)).toISOString().split('T')[0];
  };

  const [selectedWeek, setSelectedWeek] = useState(getMonday(new Date()));
  const [data, setData] = useState<ForecastRegionGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [fulfillItem, setFulfillItem] = useState<ForecastPurchaseOrder | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/forecast?week=${selectedWeek}`);
      if (!res.ok) throw new Error('Gagal mengambil data forecast');
      const json = await res.json();
      setData(json.data || json);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedWeek]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch('/api/admin/forecast/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekStartDate: selectedWeek })
      });
      const resJson = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(resJson.error || 'Gagal membuat prediksi AI');
      }
      showToast('Prediksi berhasil dibuat');
      await fetchData();
    } catch (err) {
      showToast(errorMessage(err, 'Gagal membuat prediksi'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleConfirm = async (poId: string, orderedQtyKg: number) => {
    try {
      const res = await fetch(`/api/admin/forecast/${poId}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedQtyKg })
      });
      if (!res.ok) throw new Error('Gagal mengkonfirmasi PO');
      showToast('PO dikonfirmasi');
      fetchData();
    } catch (err) {
      showToast(errorMessage(err, 'Gagal konfirmasi'));
    }
  };

  const handleConfirmAll = async () => {
    try {
      const res = await fetch('/api/admin/forecast/confirm-all', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekStartDate: selectedWeek })
      });
      if (!res.ok) throw new Error('Gagal mengkonfirmasi semua PO');
      showToast('Semua PO dikonfirmasi');
      fetchData();
    } catch (err) {
      showToast(errorMessage(err, 'Gagal konfirmasi semua'));
    }
  };

  const handleFulfillConfirm = async (actualQtyKg: number) => {
    if (!fulfillItem) return;
    const res = await fetch(`/api/admin/forecast/${fulfillItem.id}/fulfill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualReceivedQtyKg: actualQtyKg }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Gagal memproses penerimaan panen');
    showToast(`Panen diterima, +${actualQtyKg.toFixed(1)} kg masuk gudang`);
    fetchData();
  };

  const hasData = data.length > 0;
  const [expandAll, setExpandAll] = useState<boolean | null>(null); // null = pakai default per-group

  return (
    <div>
      <ForecastHeader
        selectedWeek={selectedWeek}
        setSelectedWeek={setSelectedWeek}
        isGenerating={isGenerating}
        onGenerate={handleGenerate}
        onConfirmAll={handleConfirmAll}
        data={data}
      />

      {isLoading ? (
        <div aria-busy="true">
          <div className={styles.kpiGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            {[1, 2, 3, 4].map((i) => <div key={i} className={styles.skeleton} style={{ height: 96 }} />)}
          </div>
          <div className={styles.skeleton} style={{ height: 240 }} />
        </div>
      ) : hasData ? (
        <>
          <SummaryCards data={data} />

          {/* ── Toolbar expand/collapse ── */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <button
              type="button"
              className={styles.tabButton}
              onClick={() => setExpandAll(true)}
              title="Buka semua mitra"
            >
              <ChevronsUpDown size={14} aria-hidden="true" />
              Buka Semua
            </button>
            <button
              type="button"
              className={styles.tabButton}
              onClick={() => setExpandAll(false)}
              title="Tutup semua mitra"
            >
              <ChevronsDownUp size={14} aria-hidden="true" />
              Tutup Semua
            </button>
          </div>

          {data.map((group, idx) => (
            <FarmerGroup
              key={group.farmer?.id || idx}
              farmerData={group}
              expandOverride={expandAll}
              onConfirm={handleConfirm}
              onOpenFulfill={setFulfillItem}
            />
          ))}
        </>
      ) : (
        <div className={styles.emptyCard}>
          <BrainCircuit aria-hidden="true" strokeWidth={1.5} />
          <h2>Belum ada prediksi</h2>
          <p>
            Belum ada prediksi kebutuhan bahan baku untuk minggu {selectedWeek}. AI menghitung kebutuhan dari pesanan yang sudah terkunci, lalu dikurangi stok gudang.
          </p>
          <button type="button" className={styles.actionCard} onClick={handleGenerate} disabled={isGenerating}>
            {isGenerating ? <LoaderCircle className={styles.spin} aria-hidden="true" /> : <BrainCircuit aria-hidden="true" />}
            {isGenerating ? 'Menghitung...' : 'Buat Prediksi'}
          </button>
        </div>
      )}

      {fulfillItem && (
        <FulfillModal item={fulfillItem} onClose={() => setFulfillItem(null)} onConfirm={handleFulfillConfirm} />
      )}

      {toast && <div className={styles.toast} role="status">{toast}</div>}
    </div>
  );
}
