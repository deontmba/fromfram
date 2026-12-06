"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import styles from "../../role-portal-screen.module.css";
import { errorMessage } from "@/lib/errors";
import { clsx } from "@/lib/clsx";
import { Modal, stockTone, type Ingredient } from "./shared";

// ── Modal Edit Stok Presisi ───────────────────────────────────────────────────
export function StockAdjustModal({
  ingredient,
  onClose,
  onSuccess,
}: {
  ingredient: Ingredient;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [mode, setMode] = useState<"add" | "subtract">("add");
  const [deltaInput, setDeltaInput] = useState("0");
  const [directInput, setDirectInput] = useState(String(ingredient.stockKg));
  const [tab, setTab] = useState<"delta" | "direct">("delta");
  const [reasonCategory, setReasonCategory] = useState<string>("Bahan Rusak / Busuk");
  const [customNotes, setCustomNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const delta = parseFloat(deltaInput) || 0;
  const direct = parseFloat(directInput) ?? ingredient.stockKg;

  const previewStock = tab === "delta"
    ? (mode === "add" ? ingredient.stockKg + Math.abs(delta) : Math.max(0, ingredient.stockKg - Math.abs(delta)))
    : direct;

  const QUICK_AMOUNTS = [0.5, 1, 2, 5, 10, 20];

  const SUBTRACT_REASONS = [
    "Bahan Rusak / Busuk",
    "Kedaluwarsa (Expired)",
    "Penyusutan / Selisih Timbang",
    "Uji Coba Resep / QC",
    "Koreksi Stok Opname",
    "Lainnya",
  ];

  const ADD_REASONS = [
    "Pembelian Langsung / Darurat",
    "Bonus / Retur Mitra",
    "Koreksi Stok Opname",
    "Lainnya",
  ];

  async function handleSubmit() {
    setError("");
    let deltaKg = 0;

    if (tab === "delta") {
      deltaKg = mode === "add" ? Math.abs(delta) : -Math.abs(delta);
      if (delta === 0) { setError("Masukkan jumlah yang valid (bukan 0)."); return; }
    } else {
      if (isNaN(direct) || direct < 0) { setError("Masukkan stok akhir yang valid (>= 0)."); return; }
      deltaKg = direct - ingredient.stockKg;
      if (deltaKg === 0) { setError("Stok baru sama dengan stok saat ini."); return; }
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/admin/ingredients/${ingredient.id}/adjust-stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          deltaKg,
          reasonCategory,
          notes: customNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengubah stok.");
      onSuccess();
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Terjadi kesalahan."));
    } finally {
      setIsSubmitting(false);
    }
  }

  const previewClass = { red: styles.textRed, amber: styles.textAmber, green: styles.textGreen }[stockTone(previewStock)];

  const stepper = (value: string, setValue: (v: string) => void, label: string) => (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Kurangi 0,5 kg"
          onClick={() => setValue(String(Math.max(0, parseFloat(value || "0") - 0.5)))}
        >
          <Minus aria-hidden="true" />
        </button>
        <input
          className={styles.input}
          type="number"
          step="0.01"
          min="0"
          aria-label={label}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Tambah 0,5 kg"
          onClick={() => setValue(String(parseFloat(value || "0") + 0.5))}
        >
          <Plus aria-hidden="true" />
        </button>
        <span className={styles.fieldHint}>kg</span>
      </div>
    </div>
  );

  return (
    <Modal title="Sesuaikan Stok" subtitle={ingredient.name} onClose={onClose}>
      <div className={styles.modalBody}>
        <div className={styles.statLine}>
          Stok saat ini
          <strong>{ingredient.stockKg.toFixed(2)} kg</strong>
        </div>

        <div className={styles.segmented} role="tablist">
          {(["delta", "direct"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={clsx(styles.segmentedItem, tab === t && styles.segmentedItemActive)}
              onClick={() => setTab(t)}
            >
              {t === "delta" ? "Tambah / kurangi" : "Set langsung"}
            </button>
          ))}
        </div>

        {tab === "delta" ? (
          <>
            <div className={styles.segmented}>
              <button
                type="button"
                className={clsx(styles.segmentedItem, mode === "add" && styles.segmentedItemActive)}
                aria-pressed={mode === "add"}
                onClick={() => {
                  setMode("add");
                  setReasonCategory(ADD_REASONS[0]);
                }}
              >
                <Plus aria-hidden="true" />
                Tambah stok
              </button>
              <button
                type="button"
                className={clsx(styles.segmentedItem, mode === "subtract" && styles.segmentedItemActive)}
                aria-pressed={mode === "subtract"}
                onClick={() => {
                  setMode("subtract");
                  setReasonCategory(SUBTRACT_REASONS[0]);
                }}
              >
                <Minus aria-hidden="true" />
                Kurangi stok
              </button>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Jumlah cepat</span>
              <div className={styles.chipRow}>
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={clsx(styles.chip, parseFloat(deltaInput) === amt && styles.chipActive)}
                    onClick={() => setDeltaInput(String(amt))}
                  >
                    {amt} kg
                  </button>
                ))}
              </div>
            </div>

            {stepper(deltaInput, setDeltaInput, "Jumlah kustom")}
          </>
        ) : (
          stepper(directInput, setDirectInput, "Stok akhir")
        )}

        <div className={styles.field}>
          <label className={styles.fieldLabel}>
            Kategori Alasan Penyesuaian
          </label>
          <select
            className={styles.select}
            value={reasonCategory}
            onChange={(e) => setReasonCategory(e.target.value)}
          >
            {(mode === "subtract" ? SUBTRACT_REASONS : ADD_REASONS).map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel}>
            Keterangan Tambahan (Opsional)
          </label>
          <input
            className={styles.input}
            type="text"
            placeholder="Contoh: Ditemukan 2 kg berjamur di ruang pendingin B"
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
          />
        </div>

        <div className={styles.statLine}>
          Stok setelah perubahan
          <strong className={previewClass}>
            {isNaN(previewStock) ? "-" : Math.max(0, previewStock).toFixed(2)} kg
          </strong>
        </div>

        {error && <div className={styles.notice} role="alert" style={{ margin: 0 }}>{error}</div>}
      </div>

      <div className={styles.modalFooter}>
        <button type="button" className={styles.tabButton} onClick={onClose} disabled={isSubmitting}>
          Batal
        </button>
        <button type="button" className={styles.actionCard} onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </Modal>
  );
}
