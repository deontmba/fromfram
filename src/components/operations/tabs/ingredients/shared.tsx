"use client";

import { X } from "lucide-react";
import styles from "../../role-portal-screen.module.css";
import { clsx } from "@/lib/clsx";

// ── Tipe ─────────────────────────────────────────────────────────────────────
export type Ingredient = {
  id: string;
  name: string;
  origin: string;
  supplierName: string;
  isAllergen: boolean;
  stockKg: number;
  pricePerKg: number;
  minStockKg: number;
};

export const LOW_STOCK_KG = 5;

export function stockTone(stockKg: number) {
  if (stockKg <= 0) return "red" as const;
  if (stockKg < LOW_STOCK_KG) return "amber" as const;
  return "green" as const;
}

// ── Komponen badge stok ───────────────────────────────────────────────────────
export function StockBadge({ stockKg }: { stockKg: number }) {
  const tone = stockTone(stockKg);
  if (tone === "red") return <span className={clsx(styles.tag, styles.tagRed)}>Habis</span>;
  if (tone === "amber") return <span className={clsx(styles.tag, styles.tagAmber)}>{stockKg.toFixed(1)} kg · Menipis</span>;
  return <span className={clsx(styles.tag, styles.tagGreen)}>{stockKg.toFixed(1)} kg</span>;
}

export function Modal({
  title,
  subtitle,
  wide,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.modalOverlay} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={clsx(styles.modal, wide && styles.modalWide)} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.modalHeader}>
          <div>
            <p className={styles.modalTitle}>{title}</p>
            {subtitle ? <p className={styles.modalSub}>{subtitle}</p> : null}
          </div>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Tutup">
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
