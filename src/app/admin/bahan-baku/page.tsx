"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { errorMessage } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import type { Ingredient } from "@/components/operations/tabs/ingredients/shared";

export default function BahanBakuListPage() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Ambil daftar bahan baku dari API sekali saat halaman dibuka
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/ingredients", { credentials: "include" });
        if (!res.ok) throw new Error("Gagal memuat daftar bahan baku.");
        const json = await res.json();
        setItems(json.data ?? []);
      } catch (err) {
        setError(errorMessage(err, "Gagal memuat daftar bahan baku."));
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  // Daftar yang tampil = hasil pencarian nama
  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  // Loading state
  if (isLoading) {
    return <main className="mx-auto max-w-2xl p-6">Memuat bahan baku...</main>;
  }

  // Error state
  if (error) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-700">
          {error}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Bahan Baku</h1>

      <input
        type="search"
        aria-label="Cari bahan baku"
        placeholder="Cari nama bahan..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 w-full rounded border px-3 py-2"
      />

      {/* Empty state */}
      {filtered.length === 0 ? (
        <p className="text-gray-500">
          {items.length === 0 ? "Belum ada bahan baku." : "Tidak ada bahan yang cocok."}
        </p>
      ) : (
        <ul className="divide-y rounded border">
          {filtered.map((item) => (
            <li key={item.id}>
              {/* Klik item -> halaman detail */}
              <Link
                href={`/admin/bahan-baku/${item.id}`}
                className="flex justify-between p-3 hover:bg-gray-50"
              >
                <span>
                  <span className="font-medium">{item.name}</span>
                  <span className="block text-sm text-gray-500">{item.supplierName}</span>
                </span>
                <span className="text-right text-sm">
                  {item.stockKg.toFixed(2)} kg
                  <span className="block text-gray-500">{formatRupiah(item.pricePerKg)}/kg</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}