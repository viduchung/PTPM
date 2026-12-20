"use client";

import { ListChecks, MapPinned, Settings, Users } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";

const NAV_ITEMS: NavItem[] = [
  { href: "/quan-tri/san", label: "Quản lý sân", icon: MapPinned },
  { href: "/quan-tri/khach-hang", label: "Tài khoản", icon: Users },
  { href: "/quan-tri/don-dat", label: "Duyệt đơn", icon: ListChecks },
  { href: "/quan-tri/cai-dat", label: "Cài đặt", icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="admin">
      <DashboardShell title="Quản trị" navItems={NAV_ITEMS}>
        {children}
      </DashboardShell>
    </RoleGuard>
  );
}
