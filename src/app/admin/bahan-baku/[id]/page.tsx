"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { errorMessage } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import { LOW_STOCK_KG, type Ingredient } from "@/components/operations/tabs/ingredients/shared";

export default function BahanBakuDetailPage() {
  // Ambil id dari URL, contoh: /admin/bahan-baku/abc123 -> id = "abc123"
  const { id } = useParams<{ id: string }>();

  const [item, setItem] = useState<Ingredient | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Belum ada API GET per id, jadi ambil daftar lalu cari yang id-nya cocok
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/ingredients", { credentials: "include" });
        if (!res.ok) throw new Error("Gagal memuat detail bahan baku.");
        const json = await res.json();
        const list: Ingredient[] = json.data ?? [];
        setItem(list.find((i) => i.id === id) ?? null);
      } catch (err) {
        setError(errorMessage(err, "Gagal memuat detail bahan baku."));
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [id]);

  if (isLoading) {
    return <main className="mx-auto max-w-2xl p-6">Memuat detail...</main>;
  }

  if (error) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-700">
          {error}
        </p>
      </main>
    );
  }

  // Id tidak ada di daftar (misalnya sudah dihapus)
  if (!item) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="mb-4 text-gray-500">Bahan baku tidak ditemukan.</p>
        <Link href="/admin/bahan-baku" className="text-green-700 underline">
          Kembali ke daftar
        </Link>
      </main>
    );
  }

  // Label stok, batasnya sama dengan halaman Bahan Baku admin (5 kg)
  const stockLabel =
    item.stockKg <= 0 ? "Habis" : item.stockKg < LOW_STOCK_KG ? "Menipis" : "Aman";

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/admin/bahan-baku" className="text-sm text-green-700 underline">
        &larr; Kembali ke daftar
      </Link>

      <h1 className="mb-4 mt-2 text-2xl font-semibold">{item.name}</h1>

      <dl className="grid grid-cols-2 gap-y-2 rounded border p-4">
        <dt className="text-gray-500">Asal</dt>
        <dd>{item.origin}</dd>
        <dt className="text-gray-500">Supplier</dt>
        <dd>{item.supplierName}</dd>
        <dt className="text-gray-500">Stok</dt>
        <dd>{item.stockKg.toFixed(2)} kg ({stockLabel})</dd>
        <dt className="text-gray-500">Harga acuan</dt>
        <dd>{formatRupiah(item.pricePerKg)}/kg</dd>
        <dt className="text-gray-500">Alergen</dt>
        <dd>{item.isAllergen ? "Ya" : "Tidak"}</dd>
      </dl>
    </main>
  );
}