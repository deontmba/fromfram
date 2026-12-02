"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleCheck as CheckCircleIcon, TriangleAlert as AlertIcon, Users as PeopleIcon } from "lucide-react";
import type { KpiItem, Pagination, UserRow } from "./admin-portal-config";

/**
 * Customers for the admin "Pengguna" tab: the list, its search/plan/status filters and paging
 * (all done in the browser on the full list), and the tab's KPIs.
 */
export function useAdminUsers(setError: (message: string) => void) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [userPagination, setUserPagination] = useState<Pagination | null>(null);
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(25);
  const [userSearch, setUserSearch] = useState("");
  const [userPlanFilter, setUserPlanFilter] = useState("all");
  const [userStatusFilter, setUserStatusFilter] = useState("all");
  const [usersLoading, setUsersLoading] = useState(false);

  // The filters are applied in the browser, so they are not dependencies: typing in the search
  // box used to refetch every customer on each keystroke.
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/users", { credentials: "include" });
      if (!res.ok) throw new Error("Gagal mengambil data pengguna");
      const data = await res.json();
      setUsers(data.data ?? []);
      setUserPagination(data.pagination ?? null);
    } catch (err) {
      console.error("[FETCH USERS]", err);
      setError("Gagal memuat data users");
    } finally {
      setUsersLoading(false);
    }
  }, [setError]);

  const userKpis = useMemo<KpiItem[]>(() => {
    const total = userPagination?.total ?? users.length;
    const active = users.filter((u) => u.subscriptionStatus === "ACTIVE").length;
    const pausedCancelled = users.filter(
      (u) =>
        u.subscriptionStatus === "PAUSED" || u.subscriptionStatus === "CANCELLED"
    ).length;
    return [
      { label: "Total Pengguna", value: String(total), delta: "", icon: <PeopleIcon /> },
      { label: "Langganan Aktif", value: String(active), delta: "", icon: <CheckCircleIcon /> },
      { label: "Jeda / Batal", value: String(pausedCancelled), delta: "", icon: <AlertIcon /> },
    ];
  }, [users, userPagination]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        userSearch === "" ||
        u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase());
      const matchesPlan = userPlanFilter === "all" || u.plan?.toLowerCase() === userPlanFilter.toLowerCase();
      const matchesStatus = userStatusFilter === "all" || u.subscriptionStatus?.toLowerCase() === userStatusFilter.toLowerCase();
      return matchesSearch && matchesPlan && matchesStatus;
    });
  }, [users, userSearch, userPlanFilter, userStatusFilter]);

  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / userPageSize));

  const paginatedUsers = useMemo(() => {
    const startIndex = (userPage - 1) * userPageSize;
    return filteredUsers.slice(startIndex, startIndex + userPageSize);
  }, [filteredUsers, userPage, userPageSize]);

  useEffect(() => {
    setUserPage(1);
  }, [userSearch, userPlanFilter, userStatusFilter, userPageSize]);

  useEffect(() => {
    setUserPage((currentPage) => Math.min(currentPage, totalUserPages));
  }, [totalUserPages]);

  return {
    users,
    usersLoading,
    fetchUsers,
    userKpis,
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
  };
}

export type AdminUsersState = ReturnType<typeof useAdminUsers>;
