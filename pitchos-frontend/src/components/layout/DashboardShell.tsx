"use client";

import { ExternalLink, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { useAuth } from "@/context/AuthContext";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Layout quản trị dùng chung cho CHUSAN và ADMIN: Sidebar + Topbar, responsive (mobile có menu trượt). */
export function DashboardShell({
  title,
  navItems,
  children,
}: {
  title: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLabel = navItems.find(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  )?.label;

  const nav = (
    <nav className="flex flex-col gap-1">
      <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </p>
      {navItems.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
              active
                ? "bg-primary-soft text-primary shadow-xs"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {active && <span className="absolute left-0 h-6 w-1 rounded-r-full bg-primary" />}
            <Icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const userBlock = (
    <div className="mt-auto space-y-2 border-t border-border pt-4">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
      >
        <ExternalLink className="h-4 w-4" /> Xem trang đặt sân
      </Link>
      {user && (
        <div className="flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2.5">
          <Avatar name={user.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={logout}
        className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
      >
        <LogOut className="h-4 w-4" /> Đăng xuất
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="hidden w-[264px] shrink-0 flex-col border-r border-border bg-surface p-4 lg:flex">
        <div className="mb-6 px-1 pt-1">
          <Logo size="sm" />
        </div>
        {nav}
        {userBlock}
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 animate-[fade-in_0.2s_ease-out] bg-[var(--overlay)]"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="absolute left-0 top-0 flex h-full w-[276px] flex-col border-r border-border bg-surface p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo size="sm" />
              <button
                onClick={() => setMobileOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted"
                aria-label="Đóng menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {userBlock}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{currentLabel ?? title}</p>
              <p className="truncate text-xs text-muted-foreground">Xin chào, {user?.fullName}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
