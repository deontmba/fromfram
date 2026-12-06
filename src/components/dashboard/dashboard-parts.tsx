"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  User as UserIcon,
  Package as BoxIcon,
  CalendarDays as CalendarIcon,
  History as HistoryIcon,
  MapPin as PinIcon,
  CreditCard as CardIcon,
} from "lucide-react";
import type { QuickAction } from "./dashboard-types";

export const actionIconStyles: Record<QuickAction["tone"], string> = {
  green: "bg-[#e1f6ee] text-[#11a67d]",
  teal: "bg-[#d7f7ef] text-[#11a994]",
  red: "bg-[#ffe4e2] text-[#ee6a68]",
};

function BrandMark() {
  return (
    <Link href="/" className="inline-flex items-center gap-3">
      <Image src="/icons/leaf-logo.svg" alt="FromFram logo" width={34} height={34} />
      <span className="text-[1.55rem] font-bold tracking-[-0.03em] text-[#13a981]">
        FromFram
      </span>
    </Link>
  );
}

export function QuickActionIcon({ icon }: { icon: QuickAction["icon"] }) {
  if (icon === "history") {
    return <HistoryIcon className="h-5 w-5" />;
  }

  if (icon === "address") {
    return <PinIcon className="h-5 w-5" />;
  }

  return <CardIcon className="h-5 w-5" />;
}

export function WeekHeader({
  icon,
  title,
  dateRange,
}: {
  icon: "box" | "calendar";
  title: string;
  dateRange: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#dff7ee] text-[#14af84]">
          {icon === "box" ? <BoxIcon /> : <CalendarIcon />}
        </span>
        <h2 className="text-[0.98rem] font-bold text-neutral-950">{title}</h2>
      </div>
      <p className="text-sm text-neutral-500">{dateRange}</p>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f7f7f5] text-neutral-950">
      <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6 lg:px-8">
          <BrandMark />
          <div className="flex items-center gap-2">
            <Link
              href="/subscription"
              className="inline-flex h-11 items-center justify-center rounded-2xl bg-[#e1f6ee] px-3 sm:px-5 text-sm font-bold text-[#0f8f6d] shadow-[0_8px_18px_rgba(18,184,134,0.12)] transition hover:bg-[#d5f1e6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc]"
            >
              <span className="sm:hidden">Langganan</span>
              <span className="hidden sm:inline">Kelola Langganan</span>
            </Link>
            <Link
              href="/profile"
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#12b886] px-3 sm:px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(18,184,134,0.18)] transition hover:bg-[#0fa878] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#79d9bc]"
            >
              <UserIcon aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Profil</span>
            </Link>
          </div>
        </div>
      </header>
      {children}
    </main>
  );
}
