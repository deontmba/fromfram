"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChefHat as ChefHatIcon, ChevronDown, X } from "lucide-react";
import type { DashboardViewModel } from "./dashboard-types";
import { EMPTY_LABEL, fetchDashboard, formatDateLabel } from "./dashboard-mappers";
import { actionIconStyles, DashboardShell, QuickActionIcon, WeekHeader } from "./dashboard-parts";

export function DashboardScreen() {
  const [dashboard, setDashboard] = useState<DashboardViewModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [showPaymentSuccess, setShowPaymentSuccess] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  useEffect(() => {
    // Default-nya biarkan accordion tertutup (null) bukannya langsung auto-open getTodayDayOfWeek()
    setExpandedDay(null);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("payment_success") === "true") {
        setShowPaymentSuccess(true);
        // Clean query parameter in the URL safely without reloading the page
        const newUrl = window.location.pathname + window.location.search.replace(/[?&]payment_success=true/, "").replace(/^&/, "?");
        window.history.replaceState(null, "", newUrl);
      }
    }
  }, []);

  const toggleDay = (dayKey: string) =>
    setExpandedDay((prev) => (prev === dayKey ? null : dayKey));

  const loadDashboard = useCallback(async (signal?: AbortSignal) => {
    try {
      setIsLoading(true);
      setError(null);
      const mappedDashboard = await fetchDashboard(signal);
      setDashboard(mappedDashboard);
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }

      setError(
        loadError instanceof Error ? loadError.message : "Gagal memuat dashboard.",
      );
      setDashboard(null);
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const abortController = new AbortController();
    void loadDashboard(abortController.signal);

    return () => {
      abortController.abort();
    };
  }, [loadDashboard]);

  if (isLoading) {
    return (
      <DashboardShell>
        <div className="mx-auto grid min-h-[calc(100vh-80px)] w-full max-w-[1080px] place-items-center px-5 py-12">
          <div className="rounded-lg border border-neutral-200 bg-white px-6 py-5 text-center shadow-[0_3px_12px_rgba(15,23,42,0.13)]">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#12b886]/20 border-t-[#12b886]" />
            <p className="text-sm font-semibold text-neutral-700">Memuat dashboard...</p>
          </div>
        </div>
      </DashboardShell>
    );
  }

  if (error) {
    return (
      <DashboardShell>
        <div className="mx-auto grid min-h-[calc(100vh-80px)] w-full max-w-[1080px] place-items-center px-5 py-12">
          <div className="max-w-md rounded-lg border border-[#fecdd3] bg-white px-6 py-5 text-center shadow-[0_3px_12px_rgba(15,23,42,0.13)]">
            <p className="text-sm font-bold text-[#be123c]">Dashboard belum bisa dimuat</p>
            <p className="mt-2 text-sm text-neutral-500">{error}</p>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#12b886] px-5 text-sm font-bold text-white transition hover:bg-[#0fa878] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc]"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      </DashboardShell>
    );
  }

  if (!dashboard) {
    return null;
  }

  return (
    <DashboardShell>
      <div className="mx-auto w-full max-w-[1080px] px-5 py-5">
        {showPaymentSuccess && (
          <div className="mb-5 relative overflow-hidden rounded-2xl border-2 border-[#10b981]/30 bg-[#ecfdf5] p-5 shadow-[0_10px_25px_rgba(16,185,129,0.12)] transition-all duration-300">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-extrabold text-[#0d7d59] flex items-center gap-2">
                  Pembayaran berhasil
                </h3>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#1b6b50]">
                  Pesanan subscription Anda telah aktif dan terverifikasi. Menu makanan Anda untuk minggu depan telah resmi dikunci dan tim koki serta ahli gizi kami siap menyiapkannya untuk Anda!
                </p>
              </div>
              <button
                onClick={() => setShowPaymentSuccess(false)}
                className="grid h-8 w-8 place-items-center rounded-xl bg-white/60 text-[#0d7d59] border border-[#10b981]/20 hover:bg-[#d1fae5] hover:text-[#0b6b4c] transition"
                aria-label="Tutup"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        <section className="rounded-2xl bg-[#07a982] px-5 py-5 text-white shadow-[0_12px_24px_rgba(15,23,42,0.16)] sm:px-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-white/80">
                {dashboard.subscription.label}
              </p>
              <h1 className="mt-1 text-[1.35rem] font-bold leading-tight tracking-[-0.02em]">
                {dashboard.subscription.plan}
              </h1>
              {dashboard.subscription.isEmpty ? (
                <p className="mt-2 max-w-xl text-sm text-white/85">
                  Pilih paket dan jumlah porsi, lalu menu sehat mulai diantar ke rumahmu setiap hari.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-white">
                  <span>{dashboard.subscription.servings}</span>
                  <span className="h-1 w-1 rounded-full bg-white" />
                  <span>{dashboard.subscription.status}</span>
                </div>
              )}
            </div>

            {dashboard.subscription.isEmpty ? (
              <Link
                href="/subscription/select-plan"
                className="inline-flex h-11 w-fit items-center justify-center rounded-xl bg-white px-6 text-sm font-bold text-[#087b58] shadow-[0_8px_18px_rgba(0,0,0,0.12)] transition hover:bg-[#f0fdf7]"
              >
                Pilih Paket
              </Link>
            ) : (
              <div className="w-fit rounded-xl bg-white/12 px-4 py-3 text-right">
                <p className="text-xs font-semibold text-white/65">Tagihan berikutnya</p>
                <p className="mt-1 text-[1.2rem] font-bold leading-none">
                  {dashboard.subscription.nextBilling}
                </p>
              </div>
            )}
          </div>
        </section>

        {dashboard.subscription.isEmpty ? (
          <section className="mt-5 rounded-2xl border border-neutral-200 bg-white px-5 py-6 shadow-[0_3px_12px_rgba(15,23,42,0.13)] sm:px-7">
            <h2 className="text-lg font-bold text-neutral-950">Mulai dalam 3 langkah</h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                ["1", "Pilih paket", "Tentukan durasi dan jumlah porsi."],
                ["2", "Isi alamat", "Kami antar siang dan malam ke alamatmu."],
                ["3", "Pilih menu", "Pilih menu mingguan, lalu bayar."],
              ].map(([n, title, desc]) => (
                <li key={n} className="rounded-xl bg-[#f6fbf9] p-4">
                  <span className="text-3xl font-black text-[#12b886]">{n}</span>
                  <p className="mt-2 text-sm font-bold text-neutral-950">{title}</p>
                  <p className="mt-1 text-sm text-neutral-500">{desc}</p>
                </li>
              ))}
            </ol>
            <Link
              href="/subscription/select-plan"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-[#12b886] px-6 text-sm font-bold text-white transition hover:bg-[#0fa878]"
            >
              Mulai Berlangganan
            </Link>
          </section>
        ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-neutral-200 bg-white px-5 py-5 shadow-[0_3px_12px_rgba(15,23,42,0.13)]">
            <WeekHeader
              icon="box"
              title={dashboard.currentWeek.title}
              dateRange={dashboard.currentWeek.dateRange}
            />

            <p className="mt-4 rounded-xl border border-neutral-200 bg-[#f8f8f7] px-4 py-3 text-sm text-neutral-600">
              {dashboard.currentWeek.todayDeliveryMessage}
            </p>

            <div className="mt-6 space-y-2">
              {dashboard.currentWeek.emptyMessage ? (
                <div className="rounded-lg border border-dashed border-neutral-300 bg-[#f8f8f7] px-4 py-8 text-center text-sm text-neutral-500">
                  {dashboard.currentWeek.emptyMessage}
                </div>
              ) : (
                dashboard.currentWeek.items.map((item) => {
                  const isOpen = expandedDay === item.dayKey;
                  const hasLunch = item.lunch.length > 0;
                  const hasDinner = item.dinner.length > 0;
                  const hasAnyMenu = hasLunch || hasDinner;
                  const totalItems = item.lunch.length + item.dinner.length;

                  return (
                    <article key={item.day} className="rounded-2xl border overflow-hidden transition-all border-neutral-200">
                      {/* ── Accordion header (clickable) ── */}
                      <button
                        type="button"
                        onClick={() => toggleDay(item.dayKey)}
                        className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                          isOpen ? "bg-[#f8f8f7]" : "bg-white hover:bg-[#f8f8f7]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl text-[0.65rem] font-bold bg-neutral-100 text-neutral-500">
                            {item.day.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="text-sm font-bold text-neutral-800">
                            {item.day}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Item count chip */}
                          {hasAnyMenu && (
                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[0.68rem] font-semibold text-neutral-500">
                              {totalItems} menu
                            </span>
                          )}
                          {/* Chevron */}
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-4 w-4 text-neutral-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                          />
                        </div>
                      </button>

                      {/* ── Accordion body ── */}
                      {isOpen && (
                        <div className="border-t border-neutral-100 bg-white px-4 pb-4 pt-3 space-y-3">

                          {/* Lunch section */}
                          <div>
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-600">
                              Makan Siang
                            </p>
                            {hasLunch ? (
                              <div className="space-y-2 pl-2 sm:pl-5">
                                {item.lunch.map((entry, i) => (
                                  <div key={i} className="flex gap-3 rounded-xl bg-amber-50 border border-amber-100 p-2.5">
                                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-neutral-100 border border-neutral-200 shadow-sm">
                                      {entry.imageUrl ? (
                                        <img
                                          src={entry.imageUrl}
                                          alt={entry.name}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <div className="grid h-full w-full place-items-center bg-[#fffbeb] text-amber-600">
                                          <ChefHatIcon className="h-5 w-5" />
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="text-xs font-bold text-neutral-800 leading-snug truncate max-w-[180px] sm:max-w-none">{entry.name}</span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          {entry.calories && (
                                            <span className="text-[0.65rem] font-medium text-neutral-400">{entry.calories} kkal</span>
                                          )}
                                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.65rem] font-bold text-amber-700">
                                            ×{entry.serving}
                                          </span>
                                        </div>
                                      </div>
                                      {entry.ingredients && entry.ingredients.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {entry.ingredients.map((ing, idx) => (
                                            <span key={idx} className="text-[0.58rem] text-neutral-500 bg-white border border-neutral-200/80 px-1 rounded">
                                              {ing.name} ({ing.quantity} {ing.unit})
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="pl-5 text-xs italic text-neutral-400">Belum dipilih</p>
                            )}
                          </div>

                          {/* Dinner section */}
                          <div>
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-indigo-600">
                              Makan Malam
                            </p>
                            {hasDinner ? (
                              <div className="space-y-2 pl-2 sm:pl-5">
                                {item.dinner.map((entry, i) => (
                                  <div key={i} className="flex gap-3 rounded-xl bg-indigo-50 border border-indigo-100 p-2.5">
                                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-neutral-100 border border-neutral-200 shadow-sm">
                                      {entry.imageUrl ? (
                                        <img
                                          src={entry.imageUrl}
                                          alt={entry.name}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <div className="grid h-full w-full place-items-center bg-[#f5f3ff] text-indigo-600">
                                          <ChefHatIcon className="h-5 w-5" />
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="text-xs font-bold text-neutral-800 leading-snug truncate max-w-[180px] sm:max-w-none">{entry.name}</span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          {entry.calories && (
                                            <span className="text-[0.65rem] font-medium text-neutral-400">{entry.calories} kkal</span>
                                          )}
                                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[0.65rem] font-bold text-indigo-700">
                                            ×{entry.serving}
                                          </span>
                                        </div>
                                      </div>
                                      {entry.ingredients && entry.ingredients.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {entry.ingredients.map((ing, idx) => (
                                            <span key={idx} className="text-[0.58rem] text-neutral-500 bg-white border border-neutral-200/80 px-1 rounded">
                                              {ing.name} ({ing.quantity} {ing.unit})
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="pl-5 text-xs italic text-neutral-400">Belum dipilih</p>
                            )}
                          </div>

                          {/* CTA if nothing selected */}
                          {!hasAnyMenu && (
                            <Link
                              href="/subscription/weekly-menu"
                              className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#12b886] hover:underline"
                            >
                              <span>+</span> Pilih menu untuk hari ini →
                            </Link>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {dashboard.currentWeek.trackingEnabled ? (
              <Link
                href="/delivery"
                className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#12b886] px-4 text-sm font-bold text-white shadow-[0_8px_16px_rgba(18,184,134,0.25)] transition hover:bg-[#0fa878] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc]"
              >
                Lacak Pengiriman
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="mt-5 inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-lg bg-neutral-200 px-4 text-sm font-bold text-neutral-500"
              >
                Belum ada pengiriman
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white px-5 py-5 shadow-[0_3px_12px_rgba(15,23,42,0.13)] lg:min-h-[588px]">
            <WeekHeader
              icon="calendar"
              title={dashboard.nextWeek.title}
              dateRange={dashboard.nextWeek.dateRange}
            />

            <div className="mt-6 rounded-2xl border border-[#ffc6c3] bg-[#fff1f1] p-4">
              <div className="flex gap-3">
                <div>
                  <h3 className="text-sm font-bold text-neutral-950">
                    {dashboard.nextWeek.heading}
                  </h3>
                  <p className="mt-2 text-sm text-neutral-500">
                    Batas pilih:{" "}
                    <span className="font-medium text-[#ff6767]">
                      {dashboard.nextWeek.deadline}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-neutral-500">
                    Menu: {dashboard.nextWeek.selectedMenu}
                  </p>
                  {dashboard.nextWeek.unavailableMessage ? (
                    <p className="mt-2 text-sm font-medium text-[#d45b5b]">
                      {dashboard.nextWeek.unavailableMessage}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#ade5dc] bg-[#eafffb] p-4">
              <div className="flex gap-3">
                <div>
                  <p className="text-sm leading-6 text-neutral-800">
                    {dashboard.nextWeek.reminder}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#08a77d]">
                    Sisa waktu: {dashboard.nextWeek.timeLeft}
                  </p>
                </div>
              </div>
            </div>

            {dashboard.nextWeek.canSelectMenu ? (
              <Link
                href="/subscription/weekly-menu"
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#ff666d] px-4 text-sm font-bold text-white shadow-[0_8px_16px_rgba(255,102,109,0.24)] transition hover:bg-[#f05a61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb0b4]"
              >
                Pilih Menu Sekarang
              </Link>
            ) : null}

            {/* Katalog Menu Minggu Ini/Depan */}
            {dashboard.nextWeek.catalogRecipes && dashboard.nextWeek.catalogRecipes.length > 0 ? (
              <div className="mt-6 border-t border-neutral-100 pt-5">
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                      Menu pekan {dashboard.nextWeek.catalogDateRange}
                    </h3>
                    {!dashboard.nextWeek.canSelectMenu ? (
                      <p className="mt-1 text-xs text-neutral-400">Bisa dipilih setelah periode pemilihan dibuka.</p>
                    ) : null}
                  </div>
                  <span className="text-[11px] font-bold text-teal-600 bg-teal-50 border border-teal-200/65 px-2.5 py-0.5 rounded-full shadow-sm">
                    {dashboard.nextWeek.catalogRecipes.length} Menu Pilihan
                  </span>
                </div>
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {dashboard.nextWeek.catalogRecipes.map((recipe) => (
                    <div key={recipe.id} className="flex gap-3 rounded-2xl border border-neutral-100 bg-[#fbfdfc] p-3 shadow-sm hover:border-teal-200 hover:shadow-md transition duration-200">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-neutral-100 border border-neutral-200">
                        {recipe.imageUrl ? (
                          <img
                            src={recipe.imageUrl}
                            alt={recipe.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-[#eefbf7] text-teal-600">
                            <ChefHatIcon className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-neutral-900 leading-snug line-clamp-1">{recipe.name}</h4>
                          {recipe.description && (
                            <p className="text-[10px] text-neutral-400 mt-0.5 line-clamp-1 leading-normal">{recipe.description}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {recipe.calories && (
                            <span className="text-[9px] font-bold text-teal-700 bg-teal-50 border border-teal-100 px-1.5 py-0.5 rounded">
                              {recipe.calories} kkal
                            </span>
                          )}
                          {recipe.protein && (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded">
                              {recipe.protein}g protein
                            </span>
                          )}
                        </div>
                        {recipe.ingredients && recipe.ingredients.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {recipe.ingredients.slice(0, 4).map((ing, idx) => (
                              <span
                                key={idx}
                                className={`text-[8px] font-medium px-1 py-0.2 rounded border ${
                                  ing.ingredient?.isAllergen
                                    ? "bg-amber-100 text-amber-800 border-amber-200"
                                    : "bg-neutral-50 text-neutral-500 border-neutral-200"
                                }`}
                              >
                                                {ing.ingredient?.name}
                              </span>
                            ))}
                            {recipe.ingredients.length > 4 && (
                              <span className="text-[8px] font-medium text-neutral-400 bg-neutral-50 px-1 py-0.2 rounded border border-neutral-100">
                                +{recipe.ingredients.length - 4} lainnya
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-6 border-t border-neutral-100 pt-5 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-50 text-neutral-400">
                  <ChefHatIcon className="h-6 w-6" />
                </div>
                <h3 className="mt-2 text-xs font-bold text-neutral-500">Katalog Menu Belum Tersedia</h3>
                <p className="mt-1 text-[11px] text-neutral-400 max-w-xs mx-auto">
                  Ahli gizi kami sedang menyusun daftar menu masakan lezat untuk periode ini.
                </p>
              </div>
            )}
          </section>
        </div>
        )}

        <section aria-label="Aksi cepat" className="mt-5 grid gap-5 md:grid-cols-3">
          {dashboard.quickActions.map((action) => {
            const isHistory = action.icon === "history";
            
            if (isHistory) {
              return (
                <button
                  key={action.title}
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="flex min-h-16 w-full items-center text-left gap-4 rounded-2xl border border-neutral-200 bg-white px-4 shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:border-[#a7dec9] hover:shadow-[0_8px_16px_rgba(15,23,42,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc] cursor-pointer"
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${actionIconStyles[action.tone]}`}
                  >
                    <QuickActionIcon icon={action.icon} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-neutral-950">{action.title}</span>
                    <span className="mt-1 block text-sm text-neutral-500">{action.description}</span>
                  </span>
                </button>
              );
            }

            return (
              <Link
                key={action.title}
                href={action.href}
                className="flex min-h-16 items-center gap-4 rounded-2xl border border-neutral-200 bg-white px-4 shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:border-[#a7dec9] hover:shadow-[0_8px_16px_rgba(15,23,42,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc]"
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${actionIconStyles[action.tone]}`}
                >
                  <QuickActionIcon icon={action.icon} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-neutral-950">{action.title}</span>
                  <span className="mt-1 block text-sm text-neutral-500">{action.description}</span>
                </span>
              </Link>
            );
          })}
        </section>

        {/* ── MODAL POPUP: RIWAYAT PESANAN (DELIVERED) ── */}
        {showHistoryModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl transition-all duration-300">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <h3 className="text-base font-extrabold text-neutral-900 flex items-center gap-2">
                  Riwayat Pengiriman
                </h3>
                <button
                  onClick={() => setShowHistoryModal(false)}
                  className="grid h-8 w-8 place-items-center rounded-xl bg-neutral-50 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 transition"
                  aria-label="Tutup"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 max-h-[360px] overflow-y-auto pr-1 space-y-3">
                {(() => {
                  const deliveredOrders = (dashboard.recentDeliveries || []).filter(
                    (d) => d.status === "DELIVERED"
                  );

                  if (deliveredOrders.length === 0) {
                    return (
                      <div className="py-8 text-center text-sm text-neutral-400">
                        Belum ada pesanan yang selesai diantar.
                      </div>
                    );
                  }

                  // Helper function to extract day name from date string in UTC/Local for matching DayOfWeek
                  const getDayNameFromDate = (dateString: string) => {
                    const days = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];
                    const date = new Date(dateString);
                    return days[date.getDay()];
                  };

                  return deliveredOrders.map((order) => {
                    const selections = order.weeklyBox?.mealSelections || [];
                    const orderDay = order.deliveryDate ? getDayNameFromDate(order.deliveryDate) : "";
                    const orderMealType = typeof order.mealType === "string" ? order.mealType.toUpperCase() : "";

                    // Filter so we ONLY show the menu matching the specific day and meal type of this delivery
                    const filteredSelections = selections.filter((sel) => {
                      const selDay = typeof sel.dayOfWeek === "string" ? sel.dayOfWeek.toUpperCase() : "";
                      const selMeal = typeof sel.mealType === "string" ? sel.mealType.toUpperCase() : "";
                      return selDay === orderDay && (!orderMealType || selMeal === orderMealType);
                    });

                    return (
                      <div key={order.id} className="rounded-2xl border border-neutral-100 bg-neutral-50/60 p-3.5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#118765] bg-[#dff3e9] px-2 py-0.5 rounded-full">
                            Terkirim
                          </span>
                          <span className="text-[11px] font-semibold text-neutral-400">
                            {order.deliveryDate ? formatDateLabel(order.deliveryDate) : EMPTY_LABEL}
                          </span>
                        </div>
                        <div className="mt-2.5 space-y-1 text-xs text-neutral-700">
                          <p className="font-semibold text-neutral-800">
                            Alamat: <span className="font-normal text-neutral-500">{order.address?.street}, {order.address?.city}</span>
                          </p>
                          {filteredSelections.length > 0 ? (
                            <div className="mt-2 pt-2 border-t border-neutral-100 space-y-1">
                              <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Menu Diantar:</p>
                              {filteredSelections.map((sel, idx) => (
                                <p key={idx} className="font-medium text-neutral-600">
                                  • {sel.dayOfWeek} ({sel.mealType}): <span className="font-semibold text-neutral-800">{sel.recipe?.name}</span>
                                </p>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[10px] text-neutral-400 italic mt-1">Detail menu tidak tersedia untuk slot pengiriman ini</p>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="mt-6 border-t border-neutral-100 pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(false)}
                  className="h-10 rounded-xl bg-neutral-100 px-5 text-sm font-bold text-neutral-600 transition hover:bg-neutral-200 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
