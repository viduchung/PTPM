"use client";

import { ChevronRight, ExternalLink, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Layout quản trị dùng chung cho CHUSAN và ADMIN: Sidebar cố định + Topbar đồng bộ, responsive mobile. */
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

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const currentLabel = navItems.find(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  )?.label;

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
      <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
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
            className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
              active
                ? "bg-primary-soft font-semibold text-primary ring-1 ring-inset ring-primary/15"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary" />}
            <Icon className={`h-4 w-4 shrink-0 ${active ? "text-primary" : ""}`} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const userBlock = (
    <div className="shrink-0 space-y-2 border-t border-border p-4">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
      >
        <ExternalLink className="h-4 w-4 shrink-0" /> Xem trang đặt sân
      </Link>
      {user && (
        <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface-muted/70 px-3 py-2.5">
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
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
      >
        <LogOut className="h-4 w-4 shrink-0" /> Đăng xuất
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar desktop — position: fixed cố định tuyệt đối theo khung nhìn, không bao giờ trôi khi cuộn trang */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
          <Logo size="sm" />
        </div>
        {nav}
        {userBlock}
      </aside>

      {/* Sidebar trượt mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 animate-[fade-in_0.2s_ease-out] bg-[var(--overlay)]"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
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

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[240px]">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile: hiện Logo gọn + nhãn vai trò, tránh lặp chữ Quản lý sân bị chật */}
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <Logo size="sm" showTagline={false} />
              <Badge tone="primary" className="hidden px-2 py-0.5 text-[11px] min-[380px]:inline-flex">
                {title}
              </Badge>
            </div>

            {/* PC: breadcrumb gọn 1 hàng căn giữa thanh 64px */}
            <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
              <Badge tone="primary">{title}</Badge>
              {currentLabel && (
                <>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" />
                  <span className="truncate font-semibold text-foreground">{currentLabel}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {user && (
              <div className="hidden items-center gap-2 rounded-full border border-border bg-surface-muted/60 py-1 pl-1.5 pr-3 text-xs font-medium text-muted-foreground md:flex">
                <Avatar name={user.fullName} size="sm" />
                <span className="max-w-[160px] truncate text-foreground">{user.fullName}</span>
              </div>
            )}
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
