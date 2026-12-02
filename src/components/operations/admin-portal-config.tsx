import type { ReactNode } from "react";
import {
  BrainCircuit,
  LayoutDashboard,
  NotebookTabs,
  Package as BoxIcon,
  TrendingUp as ChartArrowIcon,
  Truck as TruckIcon,
  Users as PeopleIcon,
  Wheat,
} from "lucide-react";
import styles from "./role-portal-screen.module.css";

export type KpiItem = {
  label: string;
  value: string;
  delta: string;
  icon?: ReactNode;
};

export type ActivityItem = {
  text: string;
  time: string;
  icon: ReactNode;
};

export type DeliveryRow = {
  id: string;
  user: string;
  userId: string;
  mealType: "LUNCH" | "DINNER";
  menu: string;
  address: string;
  plan: string | null;
  deliveryDate: string;
  status: "PREPARING" | "SHIPPED" | "DELIVERED";
  shippedAt: string | null;
  deliveredAt: string | null;
};

export type UserRow = {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  address: string | null;
  plan: string | null;
  servings: number | null;
  subscriptionStatus: string | null;
  goal: string | null;
  joinedAt: string;
  nextDelivery: string | null;
  totalDeliveries: number;
};

export type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export function formatDeliveryStatusLabel(status: DeliveryRow["status"]) {
  if (status === "PREPARING") return "Menyiapkan";
  if (status === "SHIPPED") return "Dikirim";
  return "Terkirim";
}

export function formatSubscriptionStatusLabel(status: string | null | undefined) {
  if (status === "ACTIVE") return "Aktif";
  if (status === "PAUSED") return "Jeda";
  if (status === "CANCELLED") return "Batal";
  return status || "-";
}

export const adminConfig = {
  title: "Panel Admin",
  subtitle: "Operasional FromFram",
  tabs: [
    { id: "dashboard", label: "Beranda", icon: LayoutDashboard },
    { id: "deliveries", label: "Pengiriman", icon: TruckIcon },
    { id: "users", label: "Pengguna", icon: PeopleIcon },
    { id: "ingredients", label: "Bahan Baku", icon: Wheat },
    { id: "reports", label: "Prediksi AI", icon: BrainCircuit },
    { id: "ledgers", label: "Pencatatan", icon: NotebookTabs },
  ],
  heroTitle: {
    dashboard: "Dasbor Operasional",
    deliveries: "Operasi Pengiriman",
    users: "Manajemen Pengguna dan Langganan",
    ingredients: "Manajemen Stok Bahan Baku",
    reports: "Prediksi Kebutuhan Pasokan",
    ledgers: "Dasbor Pencatatan",
  },
  heroSubtitle: {
    dashboard: "Pantau data operasional harian dalam satu layar.",
    deliveries: "Kontrol status batch pengiriman dan pantau alur logistik.",
    users: "Lihat status pelanggan dan dampaknya ke pengiriman berikutnya.",
    ingredients: "Pantau stok bahan baku dan lakukan restock.",
    reports: "Pantau estimasi kebutuhan bahan baku dan buat Purchase Order ke petani mitra secara otomatis.",
    ledgers: "Kelola alur transaksi pesanan, penerimaan bahan baku, serta log harian operasional.",
  },
  // Shown only until the real numbers load.
  kpis: {
    dashboard: [
      { label: "Total Pengguna", value: "-", delta: "", icon: <PeopleIcon /> },
      { label: "Langganan Aktif", value: "-", delta: "", icon: <ChartArrowIcon /> },
      { label: "Pengiriman Hari Ini", value: "-", delta: "", icon: <BoxIcon /> },
    ],
  },
  accentStrong: "#e12533",
  accentMid: "#ff575f",
  accentSoft: "#ffd5d8",
};

export const statusClass: Record<string, string> = {
  PREPARING: styles.tagAmber,
  SHIPPED: styles.tagRed,
  DELIVERED: styles.tagGreen,
  ACTIVE: styles.tagGreen,
  PAUSED: styles.tagAmber,
  CANCELLED: styles.tagRed,
  UNPAID: styles.tagAmber,
};
