"use client";

import { useState } from "react";
import styles from "../../role-portal-screen.module.css";
import { errorMessage } from "@/lib/errors";
import { clsx } from "@/lib/clsx";
import { formatRupiah } from "@/lib/format";
import { Modal, type Ingredient } from "./shared";

// ── Modal Tambah / Edit Bahan Baku Manual ─────────────────────────────────────
export function IngredientFormModal({
  initialData,
  onClose,
  onSuccess,
}: {
  initialData?: Ingredient | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const isEdit = Boolean(initialData);
  const [name, setName] = useState(initialData?.name || "");
  const [origin, setOrigin] = useState(initialData?.origin === "-" ? "" : initialData?.origin || "");
  const [supplierName, setSupplierName] = useState(initialData?.supplierName === "-" ? "" : initialData?.supplierName || "");
  const [stockKg, setStockKg] = useState(initialData !== undefined && initialData !== null ? String(initialData.stockKg) : "");
  const [pricePerKg, setPricePerKg] = useState(initialData !== undefined && initialData !== null ? String(initialData.pricePerKg) : "");
  const [minStockKg, setMinStockKg] = useState(initialData ? String(initialData.minStockKg) : "");
  const [isAllergen, setIsAllergen] = useState(initialData?.isAllergen || false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Nama bahan baku wajib diisi.";
    const stock = parseFloat(stockKg);
    if (isNaN(stock) || stock < 0) errs.stockKg = "Sisa stok harus angka 0 atau lebih.";
    const price = parseFloat(pricePerKg);
    if (isNaN(price) || price < 0) errs.pricePerKg = "Harga harus angka 0 atau lebih.";
    const minStock = parseFloat(minStockKg);
    if (isNaN(minStock) || minStock < 0) errs.minStockKg = "Stok minimum harus angka 0 atau lebih.";
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      const url = isEdit ? `/api/admin/ingredients/${initialData!.id}` : "/api/admin/ingredients";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          origin: origin.trim() || "-",
          supplierName: supplierName.trim() || "-",
          stockKg: stock,
          pricePerKg: price,
          minStockKg: minStock,
          isAllergen,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Gagal ${isEdit ? "memperbarui" : "menambahkan"} bahan baku.`);
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Terjadi kesalahan sistem saat menyimpan data."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "Ubah Bahan Baku" : "Tambah Bahan Baku"}
      subtitle={isEdit ? initialData?.name : "Detail bahan baku untuk katalog dan persediaan"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
        <div className={styles.modalBody}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              Nama bahan baku <span className={styles.required}>*</span>
            </span>
            <input
              className={styles.input}
              type="text"
              required
              placeholder="Contoh: Beras Merah Organik"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {fieldErrors.name && <p className={clsx(styles.fieldHint, styles.required)}>{fieldErrors.name}</p>}
          </label>

          <div className={styles.fieldGrid}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Asal daerah</span>
              <input
                className={styles.input}
                type="text"
                placeholder="Contoh: Cianjur"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Supplier / petani mitra</span>
              <input
                className={styles.input}
                type="text"
                placeholder="Contoh: Gapoktan Makmur"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            </label>
          </div>

          <div className={styles.fieldGrid}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                Sisa stok <span className={styles.required}>*</span>
              </span>
              <span className={styles.affixWrap}>
                <input
                  className={styles.input}
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={stockKg}
                  onChange={(e) => setStockKg(e.target.value)}
                />
                <span className={clsx(styles.affix, styles.affixEnd)}>kg</span>
              </span>
              {fieldErrors.stockKg && <p className={clsx(styles.fieldHint, styles.required)}>{fieldErrors.stockKg}</p>}
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                Harga acuan per kg <span className={styles.required}>*</span>
              </span>
              <span className={clsx(styles.affixWrap, styles.affixWrapPrefix)}>
                <span className={clsx(styles.affix, styles.affixStart)}>Rp</span>
                <input
                  className={styles.input}
                  type="number"
                  step="100"
                  min="0"
                  required
                  placeholder="0"
                  value={pricePerKg}
                  onChange={(e) => setPricePerKg(e.target.value)}
                />
              </span>
              {parseFloat(pricePerKg) > 0 && (
                <p className={styles.fieldHint}>{formatRupiah(parseFloat(pricePerKg))} / kg</p>
              )}
              {fieldErrors.pricePerKg && <p className={clsx(styles.fieldHint, styles.required)}>{fieldErrors.pricePerKg}</p>}
            </label>
          </div>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              Stok minimum <span className={styles.required}>*</span>
            </span>
            <span className={styles.affixWrap}>
              <input
                className={styles.input}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={minStockKg}
                onChange={(e) => setMinStockKg(e.target.value)}
              />
              <span className={clsx(styles.affix, styles.affixEnd)}>kg</span>
            </span>
            {fieldErrors.minStockKg && <p className={clsx(styles.fieldHint, styles.required)}>{fieldErrors.minStockKg}</p>}
          </label>

          <label className={styles.checkRow}>
            <input type="checkbox" checked={isAllergen} onChange={(e) => setIsAllergen(e.target.checked)} />
            Mengandung alergen (seafood, kacang, susu, gluten, dll.)
          </label>

          {error && <div className={styles.notice} role="alert" style={{ margin: 0 }}>{error}</div>}
        </div>

        <div className={styles.modalFooter}>
          <button type="button" className={styles.tabButton} onClick={onClose} disabled={isSubmitting}>
            Batal
          </button>
          <button type="submit" className={styles.actionCard} disabled={isSubmitting}>
            {isSubmitting ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Tambah Bahan Baku"}
          </button>
        </div>
      </form>
      {isSubmitting && <div className={styles.toast} role="status">Menyimpan bahan baku...</div>}
    </Modal>
  );
}
