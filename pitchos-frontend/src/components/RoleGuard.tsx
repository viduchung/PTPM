"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/lib/types";
import { Spinner } from "@/components/ui/States";

/** Bảo vệ route theo vai trò: chưa đăng nhập -> về trang đăng nhập; sai vai trò -> về trang chủ. */
export function RoleGuard({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/dang-nhap");
    } else if (user.role !== role) {
      router.replace("/");
    }
  }, [loading, user, role, router]);

  if (loading || !user || user.role !== role) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner label="Đang kiểm tra quyền truy cập..." />
      </div>
    );
  }

  return <>{children}</>;
}
