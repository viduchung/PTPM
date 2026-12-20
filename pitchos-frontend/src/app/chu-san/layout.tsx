"use client";

import { ListChecks, MapPinned } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";

const NAV_ITEMS: NavItem[] = [
  { href: "/chu-san/san", label: "Quản lý sân", icon: MapPinned },
  { href: "/chu-san/don-dat", label: "Duyệt đơn", icon: ListChecks },
];

export default function ChuSanLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="chusan">
      <DashboardShell title="Chủ sân" navItems={NAV_ITEMS}>
        {children}
      </DashboardShell>
    </RoleGuard>
  );
}
