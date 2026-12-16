"use client";

import {
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  UserCircle2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";

const ROLE_LABEL: Record<string, string> = {
  user: "Khách hàng",
  chusan: "Chủ sân",
  admin: "Quản trị viên",
};

export function PublicHeader() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi bấm ra ngoài.
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  // Thêm đổ bóng cho header khi trang đã cuộn - tách header khỏi nội dung.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Khóa scroll nền khi mở menu mobile.
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const navLinks: { href: string; label: string }[] = [
    { href: "/", label: "Tìm sân" },
    ...(user?.role === "user" ? [{ href: "/lich-su", label: "Lịch sử đặt sân" }] : []),
    ...(user?.role === "chusan" ? [{ href: "/chu-san/san", label: "Trang chủ sân" }] : []),
    ...(user?.role === "admin" ? [{ href: "/quan-tri/san", label: "Trang quản trị" }] : []),
  ];

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "border-border bg-surface/85 shadow-sm backdrop-blur-xl"
          : "border-transparent bg-surface/70 backdrop-blur-md"
      }`}
    >
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive(link.href)
                  ? "text-primary"
                  : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {link.label}
              {isActive(link.href) && (
                <span className="absolute inset-x-3.5 -bottom-[1px] h-0.5 rounded-full bg-primary" />
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface pl-1.5 pr-2.5 text-sm font-medium shadow-xs transition-all hover:border-border-strong hover:shadow-sm"
              >
                <Avatar name={user.fullName} size="sm" />
                <span className="hidden max-w-[120px] truncate lg:inline">{user.fullName}</span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${menuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 animate-[scale-in_0.16s_ease-out] overflow-hidden rounded-2xl border border-border bg-surface shadow-lg"
                >
                  <div className="flex items-center gap-3 border-b border-border bg-surface-muted/60 px-4 py-3.5">
                    <Avatar name={user.fullName} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <div className="px-4 py-2">
                    <Badge tone="primary">{ROLE_LABEL[user.role] ?? user.role}</Badge>
                  </div>

                  <div className="py-1 text-sm">
                    {user.role === "chusan" && (
                      <MenuLink href="/chu-san/san" icon={LayoutDashboard} onClick={() => setMenuOpen(false)}>
                        Trang quản lý Chủ sân
                      </MenuLink>
                    )}
                    {user.role === "admin" && (
                      <MenuLink href="/quan-tri/san" icon={LayoutDashboard} onClick={() => setMenuOpen(false)}>
                        Trang quản trị
                      </MenuLink>
                    )}
                    {user.role === "user" && (
                      <>
                        <MenuLink href="/lich-su" icon={CalendarClock} onClick={() => setMenuOpen(false)}>
                          Lịch sử đặt sân
                        </MenuLink>
                        <MenuLink href="/ho-so" icon={UserCircle2} onClick={() => setMenuOpen(false)}>
                          Thông tin cá nhân
                        </MenuLink>
                      </>
                    )}
                  </div>

                  <div className="border-t border-border py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
                    >
                      <LogOut className="h-4 w-4" /> Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/dang-nhap"
                className="inline-flex h-10 cursor-pointer items-center rounded-lg px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                Đăng nhập
              </Link>
              <Link
                href="/dang-ky"
                className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover hover:shadow-md"
              >
                Đăng ký
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Mở menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Menu trượt cho mobile */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 animate-[fade-in_0.2s_ease-out] bg-[var(--overlay)]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col border-l border-border bg-surface shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-4">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng menu"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {user && (
                <div className="mb-4 flex items-center gap-3 rounded-xl bg-surface-muted p-3">
                  <Avatar name={user.fullName} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[user.role] ?? user.role}</p>
                  </div>
                </div>
              )}

              <nav className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive(link.href)
                        ? "bg-primary-soft text-primary"
                        : "text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    <Search className="h-4 w-4 opacity-70" />
                    {link.label}
                  </Link>
                ))}
                {user?.role === "user" && (
                  <Link
                    href="/ho-so"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <UserCircle2 className="h-4 w-4 opacity-70" />
                    Thông tin cá nhân
                  </Link>
                )}
              </nav>
            </div>

            <div className="space-y-3 border-t border-border p-4">
              <ThemeToggle />
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    logout();
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger"
                >
                  <LogOut className="h-4 w-4" /> Đăng xuất
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/dang-nhap"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-border text-sm font-medium"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/dang-ky"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
                  >
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  href,
  icon: Icon,
  onClick,
  children,
}: {
  href: string;
  icon: typeof LogOut;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2.5 font-medium text-foreground transition-colors hover:bg-surface-muted"
    >
      <Icon className="h-4 w-4 text-muted-foreground" />
      {children}
    </Link>
  );
}
