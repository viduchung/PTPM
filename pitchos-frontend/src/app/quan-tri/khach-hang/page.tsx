"use client";

import { AtSign, Mail, Phone, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table, Tbody, Td, Thead, Tr } from "@/components/ui/Table";
import { EmptyState, ErrorState, SkeletonRow } from "@/components/ui/States";
import { getAllUsers } from "@/lib/services/auth";
import type { UserDto, UserRole } from "@/lib/types";

const ROLE_FILTERS: { value: "" | UserRole; label: string }[] = [
  { value: "", label: "Tất cả vai trò" },
  { value: "user", label: "Khách hàng" },
  { value: "chusan", label: "Chủ sân" },
  { value: "admin", label: "Quản trị viên" },
];

export default function AdminUsersPage() {
  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [users, setUsers] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setUsers(await getAllUsers());
    } catch {
      setLoadError("Không thể tải danh sách tài khoản.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (roleFilter ? users.filter((u) => u.role === roleFilter) : users),
    [users, roleFilter]
  );

  return (
    <div>
      <PageHeader title="Quản lý tài khoản" description="Danh sách toàn bộ tài khoản trong hệ thống (chỉ xem)." />

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        {ROLE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setRoleFilter(f.value)}
            className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
              roleFilter === f.value
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="Không có tài khoản nào" />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <Thead columns={["Người dùng", "Tên đăng nhập", "Liên hệ", "Vai trò"]} />
              <Tbody>
                {filtered.map((user) => (
                  <Tr key={user.id}>
                    <Td>
                      <span className="flex items-center gap-3">
                        <Avatar name={user.fullName} size="sm" />
                        <span className="font-semibold text-foreground">{user.fullName}</span>
                      </span>
                    </Td>
                    <Td>
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <AtSign className="h-3.5 w-3.5" /> {user.username}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex flex-col gap-0.5 text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5" /> {user.email}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" /> {user.phone || "—"}
                        </span>
                      </span>
                    </Td>
                    <Td>
                      <RoleBadge role={user.role} />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((user) => (
              <Card key={user.id}>
                <div className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={user.fullName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">{user.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                    </div>
                    <RoleBadge role={user.role} />
                  </div>
                  <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" /> {user.email}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" /> {user.phone || "—"}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
