"use client";

import { AtSign, Ban, LockOpen, Mail, Pencil, Phone, Search, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EditUserModal } from "@/components/user/EditUserModal";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, RoleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input, Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Table, Tbody, Td, Thead, Tr } from "@/components/ui/Table";
import { EmptyState, ErrorState, SkeletonRow } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ApiClientError } from "@/lib/apiClient";
import { deleteUser, getAllUsers, updateUserStatus } from "@/lib/services/auth";
import type { UserDto, UserRole } from "@/lib/types";

const PAGE_SIZE = 20;

const ROLE_FILTERS: { value: "" | UserRole; label: string }[] = [
  { value: "", label: "Tất cả vai trò" },
  { value: "user", label: "Khách hàng" },
  { value: "chusan", label: "Chủ sân" },
  { value: "admin", label: "Quản trị viên" },
];

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { success, error } = useToast();

  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "banned">("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const debouncedKeyword = useDebouncedValue(keyword);

  const [users, setUsers] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserDto | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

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

  const filtered = useMemo(() => {
    const kw = debouncedKeyword.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      const isActive = u.active !== false;
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "banned" && isActive) return false;
      if (!kw) return true;
      return (
        u.fullName.toLowerCase().includes(kw) ||
        u.username.toLowerCase().includes(kw) ||
        u.email.toLowerCase().includes(kw) ||
        (u.phone && u.phone.toLowerCase().includes(kw))
      );
    });
  }, [users, roleFilter, statusFilter, debouncedKeyword]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const safePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
  const pagedUsers = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleToggleBan = async (u: UserDto) => {
    const nextActive = u.active === false;
    setTogglingId(u.id);
    try {
      const updated = await updateUserStatus(u.id, nextActive);
      setUsers((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      success(nextActive ? `Đã mở khóa tài khoản @${u.username}.` : `Đã khóa (ban) tài khoản @${u.username}.`);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể cập nhật trạng thái tài khoản.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    const target = deletingUser;
    try {
      await deleteUser(target.id);
      setUsers((list) => list.filter((x) => x.id !== target.id));
      success(`Đã xóa tài khoản @${target.username}.`);
      setDeletingUser(null);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể xóa tài khoản.");
    }
  };

  return (
    <div>
      <PageHeader
        title="Quản lý tài khoản"
        description={`Danh sách toàn bộ ${users.length} tài khoản trong hệ thống (đang lọc: ${filtered.length}). Admin có thể chỉnh sửa, khóa (ban) hoặc xóa tài khoản.`}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <Input
          leadingIcon={<Search />}
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(0);
          }}
          placeholder="Tìm theo họ tên, username, email hoặc SĐT..."
          aria-label="Tìm tài khoản"
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "" | "active" | "banned");
            setPage(0);
          }}
          aria-label="Lọc theo trạng thái tài khoản"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="banned">Đã khóa (Ban)</option>
        </Select>
      </div>

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        {ROLE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => {
              setRoleFilter(f.value);
              setPage(0);
            }}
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
        <EmptyState icon={Users} title="Không có tài khoản nào phù hợp" />
      ) : (
        <>
          {/* Bảng PC — chia tỷ lệ cột cố định, hiển thị trọn 100% nút Sửa/Khóa/Xóa từ 1024px trở lên */}
          <div className="hidden md:block">
            <Table>
              <Thead
                columns={[
                  "Người dùng",
                  "Liên hệ",
                  "Vai trò & Trạng thái",
                  { label: "Thao tác", align: "right" },
                ]}
              />
              <Tbody>
                {pagedUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const isActive = u.active !== false;
                  return (
                    <Tr key={u.id}>
                      <Td className="max-w-[190px] xl:max-w-[240px]">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.fullName} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground" title={u.fullName}>
                              {u.fullName}
                              {isSelf && (
                                <span className="ml-1.5 rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">
                                  Bạn
                                </span>
                              )}
                            </p>
                            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground" title={`@${u.username}`}>
                              <AtSign className="h-3 w-3 shrink-0" />
                              <span className="truncate">{u.username}</span>
                            </p>
                          </div>
                        </div>
                      </Td>
                      <Td className="max-w-[180px] xl:max-w-[240px]">
                        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1.5" title={u.email}>
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{u.email}</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0" /> {u.phone || "—"}
                          </span>
                        </div>
                      </Td>
                      <Td>
                        <div className="flex flex-col items-start gap-1 2xl:flex-row 2xl:items-center 2xl:gap-1.5">
                          <RoleBadge role={u.role} className="px-2 py-0.5 text-[11px]" />
                          <Badge tone={isActive ? "success" : "danger"} dot className="px-2 py-0.5 text-[11px]">
                            {isActive ? "Hoạt động" : "Đã khóa"}
                          </Badge>
                        </div>
                      </Td>
                      <Td align="right" className="w-[1%] whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 px-2 text-xs"
                            onClick={() => setEditingUser(u)}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Sửa
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSelf}
                            loading={togglingId === u.id}
                            className={`h-8 gap-1 px-2 text-xs ${
                              isActive
                                ? "border-warning/40 text-warning hover:border-warning hover:bg-warning-soft"
                                : "border-primary/40 text-primary hover:border-primary hover:bg-primary-soft"
                            }`}
                            onClick={() => handleToggleBan(u)}
                          >
                            {isActive ? (
                              <>
                                <Ban className="h-3.5 w-3.5" /> Khóa
                              </>
                            ) : (
                              <>
                                <LockOpen className="h-3.5 w-3.5" /> Mở
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSelf}
                            className="h-8 w-8 shrink-0 border-danger/30 px-0 text-danger hover:border-danger hover:bg-danger-soft"
                            aria-label={`Xóa tài khoản ${u.username}`}
                            title="Xóa tài khoản"
                            onClick={() => setDeletingUser(u)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </div>

          {/* Danh sách thẻ Mobile */}
          <div className="space-y-3 md:hidden">
            {pagedUsers.map((u) => {
              const isSelf = currentUser?.id === u.id;
              const isActive = u.active !== false;
              return (
                <Card key={u.id}>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={u.fullName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">
                          {u.fullName}
                          {isSelf && (
                            <span className="ml-1.5 rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">
                              Bạn
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
                      </div>
                      <RoleBadge role={u.role} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{u.email}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0" /> {u.phone || "—"}
                        </p>
                      </div>
                      <Badge tone={isActive ? "success" : "danger"} dot>
                        {isActive ? "Hoạt động" : "Đã khóa"}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 border-t border-border pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-1 px-2 text-xs"
                        onClick={() => setEditingUser(u)}
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" /> Sửa
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSelf}
                        loading={togglingId === u.id}
                        className={`w-full gap-1 px-2 text-xs ${
                          isActive
                            ? "border-warning/40 text-warning hover:border-warning hover:bg-warning-soft"
                            : "border-primary/40 text-primary hover:border-primary hover:bg-primary-soft"
                        }`}
                        onClick={() => handleToggleBan(u)}
                      >
                        {isActive ? (
                          <>
                            <Ban className="h-3.5 w-3.5 shrink-0" /> Khóa
                          </>
                        ) : (
                          <>
                            <LockOpen className="h-3.5 w-3.5 shrink-0" /> Mở
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSelf}
                        className="w-full gap-1 border-danger/30 px-2 text-xs text-danger hover:border-danger hover:bg-danger-soft"
                        onClick={() => setDeletingUser(u)}
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" /> Xóa
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
            </div>
          )}
        </>
      )}

      <EditUserModal
        user={editingUser}
        isSelf={editingUser !== null && currentUser?.id === editingUser.id}
        onClose={() => setEditingUser(null)}
        onUpdated={(updated) => {
          setUsers((list) => list.map((x) => (x.id === updated.id ? updated : x)));
          setEditingUser(null);
        }}
      />

      <ConfirmDialog
        open={deletingUser !== null}
        title="Xóa tài khoản?"
        message={
          deletingUser
            ? `Bạn có chắc chắn muốn xóa tài khoản @${deletingUser.username} (${deletingUser.fullName})? Thao tác này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa tài khoản"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingUser(null)}
      />
    </div>
  );
}
