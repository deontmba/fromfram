"use client";

import { useState, useEffect, useCallback } from "react";
import { Pencil, Plus, Scale, Trash2, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/profile/confirm-dialog";
import { PageHeader } from "../portal-shell";
import styles from "../role-portal-screen.module.css";
import { errorMessage } from "@/lib/errors";
import { clsx } from "@/lib/clsx";
import { formatRupiah } from "@/lib/format";
import { LOW_STOCK_KG, StockBadge, type Ingredient } from "./ingredients/shared";
import { IngredientFormModal } from "./ingredients/IngredientFormModal";
import { StockAdjustModal } from "./ingredients/StockAdjustModal";
import { ImportModal } from "./ingredients/ImportModal";

// ── Komponen Utama ─────────────────────────────────────────────────────────────
export function AdminIngredientsTab() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [adjustIngredient, setAdjustIngredient] = useState<Ingredient | null>(null);
  const [showImport, setShowImport] = useState(false);

  // Search / filter
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [successToast, setSuccessToast] = useState("");

  useEffect(() => {
    if (!successToast) return;
    const timer = setTimeout(() => setSuccessToast(""), 3000);
    return () => clearTimeout(timer);
  }, [successToast]);

  const [customAlert, setCustomAlert] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant?: "default" | "destructive" | "admin";
    hideCancel?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const fetchIngredients = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/ingredients", { credentials: "include" });
      if (!res.ok) throw new Error("Gagal mengambil data bahan baku");
      const json = await res.json();
      setIngredients(json.data || []);
    } catch (err) {
      setError(errorMessage(err, "Gagal memuat data"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchIngredients(); }, [fetchIngredients]);

  // Handle delete ingredient
  function handleDeleteIngredient(item: Ingredient) {
    setCustomAlert({
      title: "Hapus Bahan Baku",
      message: `Apakah Anda yakin ingin menghapus bahan baku "${item.name}"? Bahan baku yang sedang digunakan dalam resep atau pesanan mitra tidak dapat dihapus.`,
      confirmLabel: "Ya, Hapus",
      variant: "destructive",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/ingredients/${item.id}`, {
            method: "DELETE",
            credentials: "include",
          });
          const json = await res.json();
          if (!res.ok) {
            setCustomAlert({
              title: "Gagal Menghapus",
              message: json.error || "Terjadi kesalahan saat menghapus bahan baku.",
              confirmLabel: "Tutup",
              variant: "destructive",
              hideCancel: true,
              onConfirm: () => {},
            });
            return;
          }
          await fetchIngredients();
        } catch (err) {
          setCustomAlert({
            title: "Gagal Menghapus",
            message: errorMessage(err, "Terjadi kesalahan koneksi."),
            confirmLabel: "Tutup",
            variant: "destructive",
            hideCancel: true,
            onConfirm: () => {},
          });
        }
      },
    });
  }

  // Filter & search
  const filtered = ingredients.filter((item) => {
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.supplierName.toLowerCase().includes(search.toLowerCase()) ||
      item.origin.toLowerCase().includes(search.toLowerCase());
    const matchStock =
      stockFilter === "all" ? true :
      stockFilter === "habis" ? item.stockKg <= 0 :
      stockFilter === "menipis" ? item.stockKg > 0 && item.stockKg < LOW_STOCK_KG :
      stockFilter === "aman" ? item.stockKg >= LOW_STOCK_KG : true;
    return matchSearch && matchStock;
  });

  const emptyStockCount = ingredients.filter((i) => i.stockKg <= 0).length;
  const lowStockCount = ingredients.filter((i) => i.stockKg > 0 && i.stockKg < LOW_STOCK_KG).length;

  return (
    <div>
      <PageHeader
        title="Stok Bahan Baku"
        subtitle="Kelola katalog, sesuaikan stok, atau impor dari CSV/Excel."
        actions={
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className={styles.tabButton} onClick={() => setShowImport(true)}>
              <Upload aria-hidden="true" />
              Impor
            </button>
            <button type="button" className={styles.actionCard} onClick={() => setShowAddModal(true)}>
              <Plus aria-hidden="true" />
              Tambah Bahan Baku
            </button>
          </div>
        }
      />

      {(emptyStockCount > 0 || lowStockCount > 0) && (
        <div className={clsx(styles.notice, emptyStockCount === 0 && styles.noticeWarn)}>
          {emptyStockCount > 0 && <span>{emptyStockCount} bahan habis. </span>}
          {lowStockCount > 0 && <span>{lowStockCount} bahan di bawah {LOW_STOCK_KG} kg.</span>}
        </div>
      )}

      {error && <div className={styles.notice} role="alert">{error}</div>}

      <div className={styles.toolbar}>
        <input
          className={styles.input}
          type="search"
          aria-label="Cari bahan baku"
          placeholder="Cari nama, supplier, atau asal"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={styles.select}
          aria-label="Filter stok"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
        >
          <option value="all">Semua stok</option>
          <option value="habis">Habis (0 kg)</option>
          <option value="menipis">Menipis (&lt; {LOW_STOCK_KG} kg)</option>
          <option value="aman">Aman (≥ {LOW_STOCK_KG} kg)</option>
        </select>
        {(search || stockFilter !== "all") && (
          <button type="button" className={styles.tabButton} onClick={() => { setSearch(""); setStockFilter("all"); }}>
            Reset
          </button>
        )}
      </div>

      {isLoading ? (
        <div className={styles.emptyState}>Memuat data bahan baku...</div>
      ) : (
        <div className={styles.tableShell}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Bahan baku</th>
                <th>Supplier / asal</th>
                <th>Stok</th>
                <th>Minimal Stok</th>
                <th>Harga / kg</th>
                <th aria-label="Aksi" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className={styles.tableKey}>{item.name}</span>
                    {item.isAllergen && (
                      <span className={clsx(styles.tag, styles.tagAmber)} style={{ marginLeft: "0.4rem" }}>Alergen</span>
                    )}
                  </td>
                  <td>
                    {item.supplierName || "-"}
                    <span className={styles.cellSub}>{item.origin || "-"}</span>
                  </td>
                  <td><StockBadge stockKg={item.stockKg} /></td>
                  <td className={styles.nowrap}>{item.minStockKg} kg</td>
                  <td className={styles.nowrap}>{item.pricePerKg > 0 ? formatRupiah(item.pricePerKg) : "-"}</td>
                  <td>
                    <div className={styles.rowActions}>
                      <button type="button" className={styles.tabButton} onClick={() => setAdjustIngredient(item)}>
                        <Scale aria-hidden="true" />
                        Stok
                      </button>
                      <button type="button" className={styles.tabButton} onClick={() => setEditingIngredient(item)}>
                        <Pencil aria-hidden="true" />
                        Ubah
                      </button>
                      <button
                        type="button"
                        className={clsx(styles.tabButton, styles.dangerButton)}
                        aria-label={`Hapus ${item.name}`}
                        onClick={() => handleDeleteIngredient(item)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.emptyState}>
                    {search || stockFilter !== "all"
                      ? "Tidak ada bahan baku yang cocok dengan filter."
                      : "Belum ada bahan baku."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className={styles.footNote}>
        {filtered.length} dari {ingredients.length} bahan baku
      </p>

      {showAddModal && (
        <IngredientFormModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => { fetchIngredients(); setSuccessToast("Bahan baku berhasil ditambahkan."); }}
        />
      )}

      {editingIngredient && (
        <IngredientFormModal
          initialData={editingIngredient}
          onClose={() => setEditingIngredient(null)}
          onSuccess={() => { fetchIngredients(); setSuccessToast("Bahan baku berhasil diperbarui."); }}
        />
      )}

      {successToast && (
        <div className={clsx(styles.toast, styles.toastSuccess)} role="status">{successToast}</div>
      )}

      {adjustIngredient && (
        <StockAdjustModal
          ingredient={adjustIngredient}
          onClose={() => setAdjustIngredient(null)}
          onSuccess={fetchIngredients}
        />
      )}

      {showImport && (
        <ImportModal onClose={() => setShowImport(false)} onSuccess={fetchIngredients} />
      )}

      <ConfirmDialog
        isOpen={Boolean(customAlert)}
        title={customAlert?.title ?? ""}
        message={customAlert?.message ?? ""}
        confirmLabel={customAlert?.confirmLabel ?? "OK"}
        variant={customAlert?.variant}
        hideCancel={customAlert?.hideCancel}
        onCancel={() => setCustomAlert(null)}
        onConfirm={async () => {
          if (customAlert?.onConfirm) await customAlert.onConfirm();
          setCustomAlert(null);
        }}
      />
    </div>
  );
}
