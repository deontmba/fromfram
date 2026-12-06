"use client";

import { useState, useRef } from "react";
import { FileUp, Upload } from "lucide-react";
import styles from "../../role-portal-screen.module.css";
import * as XLSX from "xlsx";
import { errorMessage } from "@/lib/errors";
import { clsx } from "@/lib/clsx";
import { formatRupiah } from "@/lib/format";
import { Modal } from "./shared";

type ImportRow = {
  name: string;
  origin: string;
  supplierName: string;
  stockKg: number;
  pricePerKg: number;
  isAllergen?: boolean;
};

type ImportResultRow = {
  name: string;
  status: "created" | "updated" | "invalid" | "not_found";
  message?: string;
};

// ── Modal Import CSV/Excel ─────────────────────────────────────────────────────
export function ImportModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedRows, setParsedRows] = useState<ImportRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [importResult, setImportResult] = useState<{
    summary: { createdCount: number; updatedCount: number; notFoundCount?: number; invalidCount: number; totalRows: number };
    results: ImportResultRow[];
  } | null>(null);
  const [submitError, setSubmitError] = useState("");

  // Download template format Excel/CSV
  function downloadTemplate(ext: "xlsx" | "csv" = "xlsx") {
    const templateData = [
      {
        "Nama Bahan Baku": "Beras Merah Organik",
        "Asal / Supplier Mitra": "Cianjur / Gapoktan Makmur",
        "Sisa Stok": 50,
        "Harga Acuan / KG": 22000,
      },
      {
        "Nama Bahan Baku": "Daging Ayam Fillet",
        "Asal / Supplier Mitra": "Bogor / PT Ternak Berkah",
        "Sisa Stok": 30,
        "Harga Acuan / KG": 46000,
      },
      {
        "Nama Bahan Baku": "Wortel Segar Brastagi",
        "Asal / Supplier Mitra": "Brastagi / Kelompok Tani Sejahtera",
        "Sisa Stok": 15.5,
        "Harga Acuan / KG": 13500,
      },
      {
        "Nama Bahan Baku": "Minyak Kelapa Murni",
        "Asal / Supplier Mitra": "Manado / CV Kelapa Nusantara",
        "Sisa Stok": 20,
        "Harga Acuan / KG": 35000,
      },
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Bahan Baku");
    XLSX.writeFile(wb, `template_impor_bahan_baku.${ext}`);
  }

  function parseFile(file: File) {
    setParseError("");
    setParsedRows(null);
    setImportResult(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

        if (!json || json.length === 0) {
          setParseError("File tidak berisi data. Pastikan ada baris data di sheet pertama.");
          return;
        }

        const sample = json[0];
        const keys = Object.keys(sample);

        // Cari kolom nama bahan baku
        const nameKey = keys.find((k) =>
          /^(nama(\s*bahan(\s*baku)?)?|name|bahan|ingredient)/i.test(k.trim())
        );

        // Cari kolom sisa stok
        const stockKey = keys.find((k) =>
          /^(sisa\s*stok(\s*\(?kg\)?)?|stok(\s*\(?kg\)?)?|stock(\s*\(?kg\)?)?|qty|jumlah|stockkg)/i.test(k.trim())
        );

        // Cari kolom harga acuan
        const priceKey = keys.find((k) =>
          /^(harga\s*acuan(\s*[\/\-]?\s*kg)?|harga(\s*[\/\-]?\s*kg)?|harga\s*per\s*kg|price(\s*per\s*kg)?|priceperkg|harga)/i.test(k.trim())
        );

        // Cari kolom asal & supplier (bisa kolom gabungan atau terpisah)
        const combinedSupplierOriginKey = keys.find((k) =>
          /^(asal\s*[\/\-]\s*supplier|supplier\s*[\/\-]\s*asal|asal\s*supplier|supplier\s*mitra)/i.test(k.trim())
        );
        const originKey = keys.find((k) =>
          /^(asal(\s*daerah|\s*lokasi|\s*wilayah)?|origin|lokasi)/i.test(k.trim())
        );
        const supplierKey = keys.find((k) =>
          /^(supplier(\s*mitra)?|mitra|pemasok|petani)/i.test(k.trim())
        );

        if (!nameKey || !stockKey) {
          setParseError(
            `Kolom minimal tidak ditemukan. Pastikan file memiliki kolom "Nama Bahan Baku" dan "Sisa Stok". Kolom yang terdeteksi: ${keys.join(", ")}`
          );
          return;
        }

        const rows: ImportRow[] = json.map((r) => {
          const rawName = String(r[nameKey] || "").trim();
          const rawStock = parseFloat(String(r[stockKey]).replace(",", ".")) || 0;
          const rawPrice = priceKey
            ? parseFloat(String(r[priceKey]).replace(/[^0-9.,]/g, "").replace(",", ".")) || 0
            : 0;

          let origin = "-";
          let supplierName = "-";

          if (combinedSupplierOriginKey && r[combinedSupplierOriginKey]) {
            const combinedVal = String(r[combinedSupplierOriginKey]).trim();
            if (combinedVal.includes("/")) {
              const parts = combinedVal.split("/").map((p) => p.trim());
              origin = parts[0] || "-";
              supplierName = parts[1] || parts[0] || "-";
            } else {
              supplierName = combinedVal || "-";
            }
          } else {
            if (originKey && r[originKey]) origin = String(r[originKey]).trim() || "-";
            if (supplierKey && r[supplierKey]) supplierName = String(r[supplierKey]).trim() || "-";
          }

          return {
            name: rawName,
            origin,
            supplierName,
            stockKg: rawStock,
            pricePerKg: rawPrice,
          };
        }).filter((r) => r.name !== "");

        if (rows.length === 0) {
          setParseError("Tidak ada baris data valid yang ditemukan dalam file.");
          return;
        }

        setParsedRows(rows);
      } catch {
        setParseError("Gagal membaca file. Pastikan format file valid (.xlsx, .xls, atau .csv).");
      }
    };
    reader.readAsBinaryString(file);
  }

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }

  async function handleImport() {
    if (!parsedRows || parsedRows.length === 0) return;
    setSubmitError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/ingredients/bulk-stock-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rows: parsedRows }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses impor.");
      setImportResult(json);
      onSuccess();
    } catch (err) {
      setSubmitError(errorMessage(err, "Terjadi kesalahan saat mengimpor."));
    } finally {
      setIsSubmitting(false);
    }
  }

  const statusTag: Record<string, { label: string; className: string }> = {
    created: { label: "Ditambahkan", className: styles.tagGreen },
    updated: { label: "Diperbarui", className: styles.tagBlue },
    not_found: { label: "Tidak ditemukan", className: styles.tagRed },
    invalid: { label: "Tidak valid", className: styles.tagAmber },
  };

  return (
    <Modal
      title="Impor Bahan Baku"
      subtitle="Unggah CSV atau Excel untuk menambah dan memperbarui bahan baku sekaligus"
      wide
      onClose={onClose}
    >
      {!importResult ? (
        <>
          <div className={styles.modalBody}>
            <div className={clsx(styles.notice, styles.noticeInfo)} style={{ margin: 0, flexDirection: "column", gap: "0.6rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", width: "100%" }}>
                <p className={styles.noticeTitle}>Format file</p>
                <div style={{ display: "flex", gap: "0.4rem" }}>
                  <button type="button" className={styles.tabButton} onClick={() => downloadTemplate("xlsx")}>
                    Template .xlsx
                  </button>
                  <button type="button" className={styles.tabButton} onClick={() => downloadTemplate("csv")}>
                    Template .csv
                  </button>
                </div>
              </div>
              <p style={{ margin: 0 }}>
                Kolom wajib: <strong>Nama Bahan Baku</strong>, <strong>Asal / Supplier Mitra</strong>, <strong>Sisa Stok</strong>, <strong>Harga Acuan / KG</strong>.
                Bahan yang sudah ada diperbarui, yang belum ada ditambahkan.
              </p>
            </div>

            <div
              className={clsx(styles.dropzone, isDragging && styles.dropzoneActive)}
              role="button"
              tabIndex={0}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
            >
              <Upload aria-hidden="true" />
              <strong>{isDragging ? "Lepaskan file di sini" : "Seret file ke sini, atau klik untuk memilih"}</strong>
              <span className={styles.fieldHint}>.xlsx, .xls, atau .csv</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                style={{ display: "none" }}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) parseFile(f); }}
              />
            </div>

            {parseError && <div className={styles.notice} role="alert" style={{ margin: 0 }}>{parseError}</div>}

            {parsedRows && (
              <>
                <p className={styles.fieldHint}>
                  <strong>{fileName}</strong>: {parsedRows.length} baris siap diimpor.
                </p>
                <div className={styles.miniTableWrap}>
                  <table className={styles.miniTable}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Nama</th>
                        <th>Supplier / asal</th>
                        <th className={styles.alignRight}>Stok</th>
                        <th className={styles.alignRight}>Harga / kg</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.map((r, i) => (
                        <tr key={i}>
                          <td>{i + 1}</td>
                          <td className={styles.tableKey}>{r.name}</td>
                          <td>
                            {r.supplierName !== "-" ? r.supplierName : "-"}
                            {r.origin !== "-" && <span className={styles.cellSub}>{r.origin}</span>}
                          </td>
                          <td className={styles.alignRight}>{r.stockKg.toFixed(2)} kg</td>
                          <td className={styles.alignRight}>{r.pricePerKg > 0 ? formatRupiah(r.pricePerKg) : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {submitError && <div className={styles.notice} role="alert" style={{ margin: 0 }}>{submitError}</div>}
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.tabButton} onClick={onClose}>
              Batal
            </button>
            <button type="button" className={styles.actionCard} onClick={handleImport} disabled={!parsedRows || isSubmitting}>
              <FileUp aria-hidden="true" />
              {isSubmitting ? "Mengimpor..." : parsedRows ? `Impor ${parsedRows.length} bahan baku` : "Impor"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={styles.modalBody}>
            <div className={styles.statGrid}>
              <div className={styles.statBox}>
                <strong className={styles.textGreen}>{importResult.summary.createdCount || 0}</strong>
                <span>Ditambahkan</span>
              </div>
              <div className={styles.statBox}>
                <strong>{importResult.summary.updatedCount || 0}</strong>
                <span>Diperbarui</span>
              </div>
              <div className={styles.statBox}>
                <strong className={styles.textAmber}>{importResult.summary.invalidCount || 0}</strong>
                <span>Tidak valid</span>
              </div>
            </div>

            <div className={styles.miniTableWrap}>
              <table className={styles.miniTable}>
                <thead>
                  <tr>
                    <th>Nama</th>
                    <th>Status</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {importResult.results.map((r, i) => (
                    <tr key={i}>
                      <td className={styles.tableKey}>{r.name}</td>
                      <td>
                        <span className={clsx(styles.tag, statusTag[r.status]?.className)}>
                          {statusTag[r.status]?.label ?? r.status}
                        </span>
                      </td>
                      <td>{r.message || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.actionCard} onClick={onClose}>
              Selesai
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
