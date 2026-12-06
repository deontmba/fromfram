"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/profile/confirm-dialog";
import { ForecastingPage } from "@/components/forecasting/ForecastingPage";
import { AdminIngredientsTab } from "./tabs/AdminIngredientsTab";
import { AdminPencatatanTab } from "./tabs/AdminPencatatanTab";
import {
  ChevronRight,
  CircleAlert,
  CircleCheck as CheckCircleIcon,
  Clock as ClockIcon,
  CreditCard,
  Package as BoxIcon,
  Plus,
  ShieldCheck,
  TrendingUp as ChartArrowIcon,
  Truck as TruckIcon,
  Users as PeopleIcon,
} from "lucide-react";
import { PageHeader, PortalShell } from "./portal-shell";
import styles from "./role-portal-screen.module.css";
import { clsx } from "@/lib/clsx";
import { useAdminUsers } from "./useAdminUsers";
import { AdminUsersTab } from "./AdminUsersTab";
import {
  adminConfig,
  formatDeliveryStatusLabel,
  statusClass,
  type ActivityItem,
  type DeliveryRow,
  type KpiItem,
} from "./admin-portal-config";

export function AdminPortalScreen() {
  const config = adminConfig;
  const [activeTab, setActiveTab] = useState(config.tabs[0].id);

  // ── Admin: Deliveries state ─────────────────────────────────────────────
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [deliveryPage, setDeliveryPage] = useState(1);
  const [deliverySearch, setDeliverySearch] = useState("");
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState("all");
  const [deliveryAreaFilter, setDeliveryAreaFilter] = useState("all");
  const [deliveryMealTypeFilter, setDeliveryMealTypeFilter] = useState("all");
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  // ── Admin: Users state ──────────────────────────────────────────────────
  const [isLoading, setLoading] = useState(false);

  // ── Shared error ────────────────────────────────────────────────────────
  const [error, setError] = useState("");
  const usersState = useAdminUsers(setError);
  const { users, fetchUsers, userKpis } = usersState;

  // Dynamic Real-time Dashboard States
  const [adminStats, setAdminStats] = useState<{
    totalUsers: number;
    activeSubscriptions: number;
    todayDeliveries: number;
  } | null>(null);
  const [adminActivities, setAdminActivities] = useState<ActivityItem[]>([]);
  // Generic custom alert state
  const [customAlert, setCustomAlert] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    variant?: "default" | "destructive" | "admin" | "nutritionist";
    hideCancel?: boolean;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Delivery CRUD UI states (admin)
  const [showDeliveryForm, setShowDeliveryForm] = useState(false);
  const [deliveryForm, setDeliveryForm] = useState({ id: "", userId: "", menu: "", address: "", deliveryDate: "", status: "PREPARING" });
  const [isDeliverySubmitting, setIsDeliverySubmitting] = useState(false);
  const [isDeletingDeliveryId, setIsDeletingDeliveryId] = useState<string | null>(null);
  const [expandedDeliveryKeys, setExpandedDeliveryKeys] = useState<Set<string>>(new Set());

  const toggleExpandDelivery = (key: string) => {
    setExpandedDeliveryKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const [pendingDeliveryAction, setPendingDeliveryAction] = useState<
    | { type: "save" }
    | { type: "advance"; id: string }
    | { type: "delete"; id: string }
    | null
  >(null);

  // Search/filter states
  const [deliveryPageSize, setDeliveryPageSize] = useState(25);

  // ── Fetch: Deliveries ───────────────────────────────────────────────────
  const fetchDeliveries = useCallback(async () => {
    setDeliveriesLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (deliveryStatusFilter !== "all") params.set("status", deliveryStatusFilter.toUpperCase());
      if (deliveryAreaFilter !== "all") params.set("area", deliveryAreaFilter);
      if (deliveryMealTypeFilter !== "all") params.set("mealType", deliveryMealTypeFilter.toUpperCase());
      if (deliverySearch) params.set("search", deliverySearch);
      params.set("page", String(deliveryPage));

      const res = await fetch(`/api/admin/deliveries?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Gagal mengambil data pengiriman");
      const data = await res.json();
      setDeliveries(data.data ?? []);
    } catch (err) {
      console.error("[FETCH DELIVERIES]", err);
      setError("Gagal memuat data deliveries");
    } finally {
      setDeliveriesLoading(false);
    }
  }, [
    deliveryStatusFilter,
    deliveryAreaFilter,
    deliveryMealTypeFilter,
    deliverySearch,
    deliveryPage,
  ]);

  // Fetch Admin Dashboard Stats & Dynamic Activities
  const fetchAdminDashboardStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dashboard", { credentials: "include" });
      if (!res.ok) throw new Error("Gagal mengambil data dashboard");
      const data = await res.json();
      setAdminStats({
        totalUsers: data.totalUsers,
        activeSubscriptions: data.activeSubscriptions,
        todayDeliveries: data.todayDeliveries,
      });

      const mapped = (data.activities || []).map((act: { text: string; time: string; icon: string }) => {
        let icon = <PeopleIcon />;
        if (act.icon === "delivery") icon = <TruckIcon />;
        if (act.icon === "payment") icon = <CreditCard />;
        return {
          text: act.text,
          time: act.time,
          icon,
        };
      });
      setAdminActivities(mapped);
    } catch (err) {
      console.error("[FETCH ADMIN DASHBOARD]", err);
    }
  }, []);

  // ── Load data saat tab aktif berubah ────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    setError("");

    const load = async () => {
      if (activeTab === "dashboard") {
        await fetchAdminDashboardStats();
      } else if (activeTab === "deliveries") {
        await Promise.all([fetchUsers(), fetchDeliveries()]);
      } else if (activeTab === "users") {
        await fetchUsers();
      }
      setLoading(false);
    };

    load();
  }, [activeTab, fetchDeliveries, fetchUsers, fetchAdminDashboardStats]);

  // ── Advance Delivery ────────────────────────────────────────────────────
  async function advanceDelivery(id: string) {
    setAdvancingId(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/deliveries/${id}/advance`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to advance delivery");
      await fetchDeliveries();
    } catch (err: unknown) {
      console.error("[ADVANCE DELIVERY]", err);
      const message =
        err instanceof Error ? err.message : "Gagal memajukan status delivery";
      setError(message);
    } finally {
      setAdvancingId(null);
    }
  }

  // Delivery CRUD handlers (frontend only, use existing admin APIs)
  async function openEditDelivery(row: DeliveryRow) {
    setDeliveryForm({
      id: row.id,
      userId: row.userId,
      menu: row.menu,
      address: row.address,
      deliveryDate: new Date(row.deliveryDate).toISOString().slice(0, 16),
      status: row.status,
    });
    setShowDeliveryForm(true);
  }

  function openCreateDelivery() {
    setDeliveryForm({ id: "", userId: "", menu: "", address: "", deliveryDate: "", status: "PREPARING" });
    setShowDeliveryForm(true);
  }

  async function handleSaveDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!isDeliveryUserIdValid) {
      setError("User ID tidak valid. Pilih user yang terdaftar terlebih dahulu.");
      return;
    }

    setPendingDeliveryAction({ type: "save" });
  }

  async function confirmSaveDelivery() {
    setIsDeliverySubmitting(true);
    setError("");
    try {
      const method = deliveryForm.id ? "PATCH" : "POST";
      const url = deliveryForm.id ? `/api/admin/deliveries/${deliveryForm.id}` : "/api/admin/deliveries";
      const body = {
        userId: deliveryForm.userId,
        menu: deliveryForm.menu,
        address: deliveryForm.address,
        deliveryDate: deliveryForm.deliveryDate ? new Date(deliveryForm.deliveryDate).toISOString() : undefined,
        status: deliveryForm.status,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Gagal menyimpan delivery");
      await fetchDeliveries();
      setShowDeliveryForm(false);
      setDeliveryForm({ id: "", userId: "", menu: "", address: "", deliveryDate: "", status: "PREPARING" });
      setPendingDeliveryAction(null);
    } catch (err) {
      console.error(err);
      setCustomAlert({
        title: "Gagal Menyimpan",
        message: "Terjadi kesalahan saat menyimpan data pengiriman (delivery).",
        confirmLabel: "Tutup",
        variant: "destructive",
        hideCancel: true,
        onConfirm: () => { },
      });
    } finally {
      setIsDeliverySubmitting(false);
    }
  }

  async function confirmDeleteDelivery(id: string) {
    setIsDeletingDeliveryId(id);
    try {
      const res = await fetch(`/api/admin/deliveries/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Gagal menghapus delivery");
      await fetchDeliveries();
    } catch (err) {
      console.error(err);
      setCustomAlert({
        title: "Gagal Menghapus",
        message: "Terjadi kesalahan saat menghapus data pengiriman (delivery).",
        confirmLabel: "Tutup",
        variant: "destructive",
        hideCancel: true,
        onConfirm: () => { },
      });
    } finally {
      setIsDeletingDeliveryId(null);
    }
  }

  async function handleConfirmDeliveryAction() {
    if (!pendingDeliveryAction) {
      return;
    }

    const action = pendingDeliveryAction;
    setPendingDeliveryAction(null);

    if (action.type === "save") {
      await confirmSaveDelivery();
      return;
    }

    if (action.type === "advance") {
      await advanceDelivery(action.id);
      return;
    }

    await confirmDeleteDelivery(action.id);
  }

  // Computed KPI values from real data
  const deliveryKpis = useMemo(() => {
    const preparing = deliveries.filter((d) => d.status === "PREPARING").length;
    const shipped = deliveries.filter((d) => d.status === "SHIPPED").length;
    const delivered = deliveries.filter((d) => d.status === "DELIVERED").length;
    return [
      { label: "Menyiapkan", value: String(preparing), delta: "", icon: <ClockIcon /> },
      { label: "Dikirim", value: String(shipped), delta: "", icon: <TruckIcon /> },
      { label: "Terkirim", value: String(delivered), delta: "", icon: <CheckCircleIcon /> },
    ];
  }, [deliveries]);


  // Filtered & Grouped deliveries by User + Week Monday
  const groupedDeliveries = useMemo(() => {
    const filtered = deliveries.filter((d) => {
      const matchesSearch =
        deliverySearch === "" ||
        d.id.toLowerCase().includes(deliverySearch.toLowerCase()) ||
        d.user.toLowerCase().includes(deliverySearch.toLowerCase()) ||
        d.menu.toLowerCase().includes(deliverySearch.toLowerCase()) ||
        d.address.toLowerCase().includes(deliverySearch.toLowerCase());
      return matchesSearch;
    });

    const groups: Record<string, {
      key: string;
      userId: string;
      user: string;
      address: string;
      weekStart: string;
      weekEnd: string;
      deliveries: DeliveryRow[];
    }> = {};

    filtered.forEach((d) => {
      const date = new Date(d.deliveryDate);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(date.setDate(diff));
      monday.setHours(0, 0, 0, 0);
      const weekStartStr = monday.toISOString().split("T")[0];

      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const weekEndStr = sunday.toISOString().split("T")[0];

      const groupKey = `${d.userId}_${weekStartStr}`;

      if (!groups[groupKey]) {
        groups[groupKey] = {
          key: groupKey,
          userId: d.userId,
          user: d.user,
          address: d.address,
          weekStart: weekStartStr,
          weekEnd: weekEndStr,
          deliveries: [],
        };
      }
      groups[groupKey].deliveries.push(d);
    });

    // Sort deliveries within each group by deliveryDate ascending
    Object.values(groups).forEach((g) => {
      g.deliveries.sort((a, b) => new Date(a.deliveryDate).getTime() - new Date(b.deliveryDate).getTime());
    });

    // Convert to array and sort by weekStart descending, then by user name
    return Object.values(groups).sort((a, b) => {
      const timeDiff = new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.user.localeCompare(b.user);
    });
  }, [deliveries, deliverySearch]);

  const totalDeliveryPages = Math.max(1, Math.ceil(groupedDeliveries.length / deliveryPageSize));

  const paginatedDeliveries = useMemo(() => {
    const startIndex = (deliveryPage - 1) * deliveryPageSize;
    return groupedDeliveries.slice(startIndex, startIndex + deliveryPageSize);
  }, [groupedDeliveries, deliveryPage, deliveryPageSize]);

  useEffect(() => {
    setDeliveryPage(1);
  }, [deliverySearch, deliveryStatusFilter, deliveryAreaFilter, deliveryPageSize]);

  useEffect(() => {
    setDeliveryPage((currentPage) => Math.min(currentPage, totalDeliveryPages));
  }, [totalDeliveryPages]);

  const isDeliveryUserIdValid = useMemo(() => {
    const normalizedUserId = deliveryForm.userId.trim();
    if (!normalizedUserId) {
      return true;
    }

    return users.some((user) => user.id === normalizedUserId);
  }, [deliveryForm.userId, users]);

  const selectedDeliveryAction = useMemo(() => {
    if (!pendingDeliveryAction) {
      return null;
    }

    if (pendingDeliveryAction.type === "save") {
      return {
        title: deliveryForm.id ? "Konfirmasi Perubahan Delivery" : "Konfirmasi Delivery Baru",
        message: deliveryForm.id
          ? "Pastikan detail delivery sudah benar sebelum perubahan disimpan."
          : "Pastikan detail delivery sudah benar sebelum delivery baru dibuat.",
        confirmLabel: deliveryForm.id ? "Ya, Simpan" : "Ya, Buat Delivery",
        variant: "admin" as const,
      };
    }

    if (pendingDeliveryAction.type === "advance") {
      return {
        title: "Konfirmasi Advance Status",
        message: "Apakah Anda yakin ingin memajukan status delivery ini?",
        confirmLabel: "Ya, Advance",
        variant: "admin" as const,
      };
    }

    return {
      title: "Konfirmasi Hapus Delivery",
      message: "Apakah Anda yakin ingin menghapus delivery ini? Tindakan ini tidak dapat dibatalkan.",
      confirmLabel: "Ya, Hapus",
      variant: "destructive" as const,
    };
  }, [deliveryForm.id, pendingDeliveryAction]);


  // Get KPIs based on active tab
  const currentKpis = useMemo<KpiItem[]>(() => {
    if (activeTab === "dashboard" && adminStats) {
      return [
        { label: "Total Pengguna", value: String(adminStats.totalUsers), delta: "", icon: <PeopleIcon /> },
        { label: "Langganan Aktif", value: String(adminStats.activeSubscriptions), delta: "", icon: <ChartArrowIcon /> },
        { label: "Pengiriman Hari Ini", value: String(adminStats.todayDeliveries), delta: "", icon: <BoxIcon /> },
      ];
    }
    if (activeTab === "deliveries") return deliveryKpis;
    if (activeTab === "users") return userKpis;
    return config.kpis[activeTab as keyof typeof config.kpis] || [];
  }, [activeTab, config.kpis, deliveryKpis, userKpis, adminStats]);

  // These tabs render their own header.
  const showPageHeader = !["ledgers", "reports", "ingredients"].includes(activeTab);

  return (
    <>
      <PortalShell
        title={config.title}
        subtitle={config.subtitle}
        icon={ShieldCheck}
        accent={{ strong: config.accentStrong, mid: config.accentMid, soft: config.accentSoft }}
        tabs={config.tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      >
            <div className={styles.contentWrap} key={activeTab}>
              {showPageHeader && (
                <>
                  <PageHeader
                    title={config.heroTitle[activeTab as keyof typeof config.heroTitle]}
                    subtitle={config.heroSubtitle[activeTab as keyof typeof config.heroSubtitle]}
                    actions={
                      activeTab === "deliveries" ? (
                        <button type="button" className={styles.actionCard} onClick={openCreateDelivery}>
                          <Plus aria-hidden="true" />
                          Tambah Pengiriman
                        </button>
                      ) : null
                    }
                  />

                  {error && (
                    <div className={styles.notice} role="alert">
                      <CircleAlert aria-hidden="true" />
                      <p className={styles.noticeTitle}>{error}</p>
                    </div>
                  )}

                  {currentKpis.length > 0 && (
                    <div className={styles.kpiGrid}>
                      {currentKpis.map((kpi) => (
                        <article key={kpi.label} className={styles.kpiCard}>
                          <div className={styles.kpiRow}>
                            <p className={styles.kpiLabel} style={{ margin: 0 }}>{kpi.label}</p>
                            {kpi.icon ? <span className={styles.activityIcon}>{kpi.icon}</span> : null}
                          </div>
                          <p className={styles.kpiValue}>{kpi.value}</p>
                          {kpi.delta ? <p className={styles.deltaBadge}>{kpi.delta}</p> : null}
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}

              {isLoading && <div className={styles.emptyState}>Memuat data...</div>}

              {/* ── ADMIN: DELIVERIES TAB ─────────────────────────────────── */}
              {activeTab === "deliveries" && !deliveriesLoading ? (
                <>
                  {showDeliveryForm && (
                    <form onSubmit={handleSaveDelivery} className={styles.formCard}>
                      <h2 className={styles.formTitle}>{deliveryForm.id ? "Ubah Pengiriman" : "Pengiriman Baru"}</h2>
                      <div className={styles.deliveryFormGrid}>
                        <label className={styles.deliveryField}>
                          <span className={styles.deliveryFieldLabel}>User ID</span>
                          <input
                            className={clsx(styles.input, deliveryForm.userId && !isDeliveryUserIdValid && styles.deliveryFieldInvalidInput)}
                            placeholder="cmoz814qj0007lkw262riq2a0"
                            required
                            value={deliveryForm.userId}
                            onChange={e => setDeliveryForm({ ...deliveryForm, userId: e.target.value })}
                          />
                          {deliveryForm.userId && !isDeliveryUserIdValid && (
                            <span className={styles.deliveryFieldWarning}>User ID tidak ditemukan. Pastikan user sudah terdaftar.</span>
                          )}
                        </label>

                        <label className={styles.deliveryField}>
                          <span className={styles.deliveryFieldLabel}>Menu</span>
                          <input className={styles.input} placeholder="Salmon Bowl Sehat" required value={deliveryForm.menu} onChange={e => setDeliveryForm({ ...deliveryForm, menu: e.target.value })} />
                        </label>

                        <label className={styles.deliveryField}>
                          <span className={styles.deliveryFieldLabel}>Alamat</span>
                          <input className={styles.input} placeholder="Cimahi, Jawa Barat" required value={deliveryForm.address} onChange={e => setDeliveryForm({ ...deliveryForm, address: e.target.value })} />
                        </label>

                        <label className={styles.deliveryField}>
                          <span className={styles.deliveryFieldLabel}>Tanggal Pengiriman</span>
                          <input className={styles.input} type="datetime-local" value={deliveryForm.deliveryDate} onChange={e => setDeliveryForm({ ...deliveryForm, deliveryDate: e.target.value })} />
                        </label>

                        <label className={styles.deliveryField}>
                          <span className={styles.deliveryFieldLabel}>Status</span>
                          <select className={styles.select} value={deliveryForm.status} onChange={e => setDeliveryForm({ ...deliveryForm, status: e.target.value })}>
                            <option value="PREPARING">Menyiapkan</option>
                            <option value="SHIPPED">Dikirim</option>
                            <option value="DELIVERED">Terkirim</option>
                          </select>
                        </label>
                      </div>
                      <div className={styles.formActions}>
                        <button type="button" className={styles.tabButton} onClick={() => setShowDeliveryForm(false)}>
                          Batal
                        </button>
                        <button type="submit" className={styles.actionCard} disabled={isDeliverySubmitting}>
                          {isDeliverySubmitting ? "Menyimpan..." : deliveryForm.id ? "Simpan Perubahan" : "Buat Pengiriman"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Search & Filter */}
                  <div className={styles.searchRow}>
                    <input
                      className={styles.input}
                      type="search"
                      aria-label="Cari pengiriman"
                      placeholder="Cari ID, pengguna, atau menu"
                      value={deliverySearch}
                      onChange={(e) => setDeliverySearch(e.target.value)}
                    />
                    <select
                      className={styles.select}
                      aria-label="Filter status"
                      value={deliveryStatusFilter}
                      onChange={(e) => setDeliveryStatusFilter(e.target.value)}
                    >
                      <option value="all">Semua status</option>
                      <option value="preparing">Menyiapkan</option>
                      <option value="shipped">Dikirim</option>
                      <option value="delivered">Terkirim</option>
                    </select>
                    <select
                      className={styles.select}
                      aria-label="Filter waktu makan"
                      value={deliveryMealTypeFilter}
                      onChange={(e) => setDeliveryMealTypeFilter(e.target.value)}
                    >
                      <option value="all">Semua waktu makan</option>
                      <option value="lunch">Makan Siang</option>
                      <option value="dinner">Makan Malam</option>
                    </select>
                    <select
                      className={styles.select}
                      aria-label="Filter area"
                      value={deliveryAreaFilter}
                      onChange={(e) => setDeliveryAreaFilter(e.target.value)}
                    >
                      <option value="all">Semua area</option>
                      <option value="jakarta">Jakarta</option>
                      <option value="tangerang">Tangerang</option>
                      <option value="bekasi">Bekasi</option>
                      <option value="depok">Depok</option>
                    </select>
                  </div>

                  {/* Table */}
                  <div className={styles.tableShell}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Pekan</th>
                          <th>Pengguna</th>
                          <th>Menu</th>
                          <th>Alamat</th>
                          <th>Status</th>
                          <th aria-label="Aksi" />
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedDeliveries.length === 0 ? (
                          <tr>
                            <td colSpan={6} className={styles.emptyState}>
                              Belum ada data pengiriman.
                            </td>
                          </tr>
                        ) : (
                          paginatedDeliveries.map((row) => {
                            const total = row.deliveries.length;
                            const delivered = row.deliveries.filter(d => d.status === 'DELIVERED').length;
                            const shipped = row.deliveries.filter(d => d.status === 'SHIPPED').length;
                            const preparing = row.deliveries.filter(d => d.status === 'PREPARING').length;

                            let statusText = "Menyiapkan";
                            let statusVariant: "PREPARING" | "SHIPPED" | "DELIVERED" = "PREPARING";
                            if (delivered === total) {
                              statusText = "Terkirim semua";
                              statusVariant = "DELIVERED";
                            } else if (delivered > 0 || shipped > 0) {
                              statusText = `Proses (${delivered}/${total} terkirim)`;
                              statusVariant = "SHIPPED";
                            }

                            const weekLabel = new Date(row.weekStart).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short'
                            }) + " - " + new Date(row.weekEnd).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            });

                            const isExpanded = expandedDeliveryKeys.has(row.key);

                            return (
                              <Fragment key={row.key}>
                                <tr style={{ cursor: "pointer" }} onClick={() => toggleExpandDelivery(row.key)}>
                                  <td className={styles.tableKey}>
                                    <span className={clsx(styles.expandToggle, isExpanded && styles.expandToggleOpen)}>
                                      <ChevronRight aria-hidden="true" />
                                      {new Date(row.weekStart).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                    </span>
                                  </td>
                                  <td className={styles.tableKey}>{row.user}</td>
                                  <td className={styles.nowrap}>{total} menu</td>
                                  <td>{row.address}</td>
                                  <td>
                                    <span className={clsx(styles.tag, statusClass[statusVariant])}>
                                      {statusText}
                                    </span>
                                  </td>
                                  <td style={{ textAlign: "right" }}>
                                    <button
                                      type="button"
                                      className={styles.tabButton}
                                      aria-expanded={isExpanded}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExpandDelivery(row.key);
                                      }}
                                    >
                                      {isExpanded ? "Tutup" : "Detail"}
                                    </button>
                                  </td>
                                </tr>
                                {isExpanded && (
                                  <tr className={styles.detailRow}>
                                    <td colSpan={6}>
                                      <div className={styles.detailHead}>
                                        <p className={styles.detailTitle}>Jadwal harian {weekLabel}</p>
                                        <span>
                                          {total} total · {preparing} menyiapkan · {shipped} dikirim · {delivered} terkirim
                                        </span>
                                      </div>
                                      <div className={styles.detailGrid}>
                                        {row.deliveries.map((d) => {
                                          const dateLabel = new Date(d.deliveryDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
                                          return (
                                            <div key={d.id} className={styles.detailCard}>
                                              <div>
                                                <div className={styles.detailCardHead}>
                                                  <span>{dateLabel}</span>
                                                  <span className={clsx(styles.tag, statusClass[d.status])}>
                                                    {formatDeliveryStatusLabel(d.status)}
                                                  </span>
                                                </div>
                                                <p className={styles.detailCardTitle}>{d.menu}</p>
                                                <span className={styles.cellSub}>ID {d.id.slice(0, 8)}</span>
                                              </div>
                                              <div className={styles.detailCardActions}>
                                                <button
                                                  type="button"
                                                  className={clsx(styles.tabButton, styles.dangerButton)}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setPendingDeliveryAction({ type: "delete", id: d.id });
                                                  }}
                                                >
                                                  Hapus
                                                </button>
                                                <button
                                                  type="button"
                                                  className={styles.tabButton}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    openEditDelivery(d);
                                                  }}
                                                >
                                                  Ubah
                                                </button>
                                                {d.status !== 'DELIVERED' && (
                                                  <button
                                                    type="button"
                                                    className={styles.actionCard}
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setPendingDeliveryAction({ type: "advance", id: d.id });
                                                    }}
                                                  >
                                                    {d.status === 'PREPARING' ? 'Kirim' : 'Selesai'}
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className={styles.paginationBar}>
                    <p className={styles.paginationInfo}>
                      {groupedDeliveries.length === 0 ? 0 : (deliveryPage - 1) * deliveryPageSize + 1}
                      -{Math.min(deliveryPage * deliveryPageSize, groupedDeliveries.length)} dari {groupedDeliveries.length} batch mingguan
                    </p>
                    <div className={styles.paginationControls}>
                      <select
                        className={styles.select}
                        aria-label="Baris per halaman"
                        value={deliveryPageSize}
                        onChange={(e) => setDeliveryPageSize(Number(e.target.value))}
                        style={{ width: "auto" }}
                      >
                        <option value="10">10 / halaman</option>
                        <option value="25">25 / halaman</option>
                        <option value="50">50 / halaman</option>
                        <option value="100">100 / halaman</option>
                      </select>
                      <button
                        type="button"
                        className={clsx(styles.tabButton, styles.paginationButton)}
                        onClick={() => setDeliveryPage((currentPage) => Math.max(1, currentPage - 1))}
                        disabled={deliveryPage === 1}
                      >
                        Sebelumnya
                      </button>
                      <span className={styles.paginationPageLabel}>
                        {deliveryPage} / {totalDeliveryPages}
                      </span>
                      <button
                        type="button"
                        className={clsx(styles.tabButton, styles.paginationButton)}
                        onClick={() => setDeliveryPage((currentPage) => Math.min(totalDeliveryPages, currentPage + 1))}
                        disabled={deliveryPage === totalDeliveryPages}
                      >
                        Berikutnya
                      </button>
                    </div>
                  </div>
                </>
              ) : null}

              {/* ── ADMIN: USERS TAB ──────────────────────────────────────── */}
              {activeTab === "users" && !usersState.usersLoading ? <AdminUsersTab state={usersState} /> : null}

              {activeTab === "reports" ? <ForecastingPage /> : null}

              {activeTab === "ledgers" ? <AdminPencatatanTab /> : null}

              {activeTab === "ingredients" ? <AdminIngredientsTab /> : null}

              {/* ── DASHBOARD TAB: Activities ────────────────────────────── */}
              {activeTab === "dashboard" ? (
                <section className={styles.activityCard}>
                  <h2 className={styles.activityHeader}>Aktivitas Terkini</h2>
                  {adminActivities.length === 0 ? (
                    <p className={styles.emptyState}>Belum ada aktivitas.</p>
                  ) : (
                    <ul className={styles.activityList}>
                      {adminActivities.map((activity, index) => (
                        <li key={`${activity.text}-${index}`} className={styles.activityItem}>
                          <span className={styles.activityIcon}>{activity.icon}</span>
                          <div>
                            <p className={styles.activityText}>{activity.text}</p>
                            {activity.time ? <p className={styles.activityTime}>{activity.time}</p> : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}
            </div>
      </PortalShell>
      <ConfirmDialog
        isOpen={Boolean(selectedDeliveryAction)}
        title={selectedDeliveryAction?.title ?? ""}
        message={selectedDeliveryAction?.message ?? ""}
        confirmLabel={selectedDeliveryAction?.confirmLabel ?? ""}
        cancelLabel="Batal"
        variant={selectedDeliveryAction?.variant}
        isConfirming={isDeliverySubmitting || Boolean(advancingId) || Boolean(isDeletingDeliveryId)}
        onCancel={() => setPendingDeliveryAction(null)}
        onConfirm={() => {
          void handleConfirmDeliveryAction();
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(customAlert)}
        title={customAlert?.title ?? ""}
        message={customAlert?.message ?? ""}
        confirmLabel={customAlert?.confirmLabel ?? "OK"}
        cancelLabel={customAlert?.cancelLabel}
        variant={customAlert?.variant}
        hideCancel={customAlert?.hideCancel}
        onCancel={() => setCustomAlert(null)}
        onConfirm={async () => {
          if (customAlert?.onConfirm) {
            await customAlert.onConfirm();
          }
          setCustomAlert(null);
        }}
      />
    </>
  );
}
