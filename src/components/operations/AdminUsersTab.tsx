"use client";

import { clsx } from "@/lib/clsx";
import styles from "./role-portal-screen.module.css";
import { formatSubscriptionStatusLabel, statusClass } from "./admin-portal-config";
import type { AdminUsersState } from "./useAdminUsers";

/** Table of customers with search, plan and status filters and paging. */
export function AdminUsersTab({ state }: { state: AdminUsersState }) {
  const {
    userSearch,
    setUserSearch,
    userPlanFilter,
    setUserPlanFilter,
    userStatusFilter,
    setUserStatusFilter,
    userPage,
    setUserPage,
    userPageSize,
    setUserPageSize,
    filteredUsers,
    paginatedUsers,
    totalUserPages,
  } = state;

  return (
    <>
      <div className={styles.searchRow}>
        <input
          className={styles.input}
          type="search"
          aria-label="Cari pengguna"
          placeholder="Cari nama atau email"
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
        />
        <select
          className={styles.select}
          aria-label="Filter paket"
          value={userPlanFilter}
          onChange={(e) => setUserPlanFilter(e.target.value)}
        >
          <option value="all">Semua paket</option>
          <option value="mingguan">Mingguan</option>
          <option value="bulanan">Bulanan</option>
          <option value="tahunan">Tahunan</option>
        </select>
        <select
          className={styles.select}
          aria-label="Filter status"
          value={userStatusFilter}
          onChange={(e) => setUserStatusFilter(e.target.value)}
        >
          <option value="all">Semua status</option>
          <option value="active">Aktif</option>
          <option value="paused">Jeda</option>
          <option value="cancelled">Batal</option>
        </select>
      </div>

      <div className={styles.tableShell}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Alamat</th>
              <th>Paket</th>
              <th>Status</th>
              <th>Porsi</th>
              <th>Pengiriman</th>
              <th>Bergabung</th>
              <th>Kirim berikutnya</th>
            </tr>
          </thead>
          <tbody>
            {paginatedUsers.length === 0 ? (
              <tr>
                <td colSpan={8} className={styles.emptyState}>
                  Tidak ada pengguna yang cocok.
                </td>
              </tr>
            ) : (
              paginatedUsers.map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className={styles.tableKey}>{row.name}</span>
                    <span className={styles.cellSub}>{row.email}</span>
                    {row.phoneNumber && <span className={styles.cellSub}>{row.phoneNumber}</span>}
                  </td>
                  <td>{row.address || "-"}</td>
                  <td>
                    {row.plan ? (
                      <span className={clsx(styles.tag, styles.tagGray)}>{row.plan}</span>
                    ) : "-"}
                  </td>
                  <td>
                    <span className={clsx(styles.tag, statusClass[row.subscriptionStatus || ""])}>
                      {formatSubscriptionStatusLabel(row.subscriptionStatus)}
                    </span>
                  </td>
                  <td className={styles.nowrap}>{row.servings ?? "-"}</td>
                  <td className={styles.nowrap}>{row.totalDeliveries}</td>
                  <td className={styles.nowrap}>
                    {new Date(row.joinedAt).toLocaleDateString("id-ID")}
                  </td>
                  <td className={styles.nowrap}>
                    {row.nextDelivery
                      ? new Date(row.nextDelivery).toLocaleDateString("id-ID")
                      : "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.paginationBar}>
        <p className={styles.paginationInfo}>
          {filteredUsers.length === 0 ? 0 : (userPage - 1) * userPageSize + 1}
          -{Math.min(userPage * userPageSize, filteredUsers.length)} dari {filteredUsers.length} pengguna
        </p>
        <div className={styles.paginationControls}>
          <select
            className={styles.select}
            aria-label="Baris per halaman"
            value={userPageSize}
            onChange={(e) => setUserPageSize(Number(e.target.value))}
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
            onClick={() => setUserPage((currentPage) => Math.max(1, currentPage - 1))}
            disabled={userPage === 1}
          >
            Sebelumnya
          </button>
          <span className={styles.paginationPageLabel}>
            {userPage} / {totalUserPages}
          </span>
          <button
            type="button"
            className={clsx(styles.tabButton, styles.paginationButton)}
            onClick={() => setUserPage((currentPage) => Math.min(totalUserPages, currentPage + 1))}
            disabled={userPage === totalUserPages}
          >
            Berikutnya
          </button>
        </div>
      </div>
    </>
  );
}
