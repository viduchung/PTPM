"use client";

import {
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Search,
  UserCircle2,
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
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi bấm ra ngoài hoặc nhấn Escape.
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Thêm đổ bóng cho header khi trang đã cuộn - tách header khỏi nội dung.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
      <div className="container-page flex h-[68px] items-center justify-between gap-2 sm:gap-4">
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
                  className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] animate-[scale-in_0.16s_ease-out] overflow-hidden rounded-2xl border border-border bg-surface shadow-lg"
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
                    <div className="md:hidden">
                      <MenuLink href="/" icon={Search} onClick={() => setMenuOpen(false)}>
                        Tìm sân
                      </MenuLink>
                    </div>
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

                  <div className="border-t border-border px-4 py-2.5 sm:hidden">
                    <ThemeToggle />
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
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/dang-nhap"
                className="inline-flex h-9 cursor-pointer items-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted sm:h-10 sm:px-4 sm:text-sm"
              >
                Đăng nhập
              </Link>
              <Link
                href="/dang-ky"
                className="inline-flex h-9 cursor-pointer items-center whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover hover:shadow-md sm:h-10 sm:px-4 sm:text-sm"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      </div>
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
