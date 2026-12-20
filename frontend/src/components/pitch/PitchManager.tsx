"use client";

import { ImageOff, MapPin, MapPinned, Pencil, Plus, Power, Search, Trash2, Wrench } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CreatePitchModal } from "@/components/pitch/CreatePitchModal";
import { EditPitchModal } from "@/components/pitch/EditPitchModal";
import { PitchStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input, Select } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui/States";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { deletePitch, getMyPitches, listPitches, updatePitchStatus } from "@/lib/services/pitches";
import { formatCurrency } from "@/lib/utils/currency";
import { ApiClientError } from "@/lib/apiClient";
import { useToast } from "@/context/ToastContext";
import type { PitchDto, PitchStatus } from "@/lib/types";

const PAGE_SIZE = 12;

const PITCH_TYPE_LABEL: Record<string, string> = {
  san_5: "Sân 5 người",
  san_7: "Sân 7 người",
  san_10: "Sân 10 người",
};

interface PitchManagerProps {
  /** 'owner': chỉ tải & quản lý sân của chính chủ sân; 'admin': tải & quản lý toàn bộ sân. */
  scope?: "owner" | "admin";
  title?: string;
  description?: string;
}

/** Quản lý sân dùng chung cho chủ sân và admin: đăng sân mới, sửa, đổi trạng thái, xóa. */
export function PitchManager({ scope = "admin", title = "Quản lý sân", description }: PitchManagerProps) {
  const { success, error } = useToast();
  const [pitches, setPitches] = useState<PitchDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingPitch, setEditingPitch] = useState<PitchDto | null>(null);
  const [deletingPitch, setDeletingPitch] = useState<PitchDto | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | PitchStatus>("");
  const [page, setPage] = useState(0);
  const debouncedKeyword = useDebouncedValue(keyword);

  const filtered = useMemo(() => {
    const kw = debouncedKeyword.trim().toLowerCase();
    return pitches.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!kw) return true;
      return p.name.toLowerCase().includes(kw) || p.address.toLowerCase().includes(kw);
    });
  }, [pitches, debouncedKeyword, statusFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const safePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
  const pagedPitches = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPitches(scope === "owner" ? await getMyPitches() : await listPitches());
    } catch {
      setLoadError("Không thể tải danh sách sân.");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (p: PitchDto) => {
    const next = p.status === "hoat_dong" ? "bao_tri" : "hoat_dong";
    setTogglingId(p.id);
    try {
      const updated = await updatePitchStatus(p.id, next);
      setPitches((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      success(next === "hoat_dong" ? "Đã mở lại sân." : "Đã chuyển sân sang bảo trì.");
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể đổi trạng thái sân.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPitch) return;
    const target = deletingPitch;
    try {
      await deletePitch(target.id);
      setPitches((list) => list.filter((x) => x.id !== target.id));
      success(`Đã xóa sân “${target.name}”.`);
      setDeletingPitch(null);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể xóa sân.");
    }
  };

  const countNote =
    scope === "owner"
      ? `Bạn đang sở hữu ${pitches.length} sân (hiển thị ${filtered.length} sân).`
      : `Có ${pitches.length} sân trong hệ thống (hiển thị ${filtered.length} sân).`;

  return (
    <div>
      <PageHeader
        title={title}
        description={description ? `${description} (${filtered.length}/${pitches.length} sân)` : countNote}
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Đăng sân mới
          </Button>
        }
      />

      {!loading && !loadError && pitches.length > 0 && (
        <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_220px]">
          <Input
            leadingIcon={<Search />}
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
            placeholder="Tìm sân theo tên hoặc địa chỉ..."
            aria-label="Tìm sân theo tên hoặc địa chỉ"
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | PitchStatus);
              setPage(0);
            }}
            aria-label="Lọc theo trạng thái sân"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="hoat_dong">Đang hoạt động</option>
            <option value="bao_tri">Đang bảo trì</option>
          </Select>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title={
            pitches.length === 0
              ? scope === "owner"
                ? "Bạn chưa đăng sân nào"
                : "Chưa có sân nào"
              : "Không tìm thấy sân phù hợp"
          }
          description={
            pitches.length === 0
              ? "Đăng sân đầu tiên để bắt đầu nhận đơn đặt."
              : "Thử thay đổi từ khóa hoặc bộ lọc."
          }
          action={
            pitches.length === 0 ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Đăng sân mới
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setKeyword("");
                  setStatusFilter("");
                  setPage(0);
                }}
              >
                Xóa bộ lọc
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {pagedPitches.map((p) => (
              <Card key={p.id} className="flex flex-col overflow-hidden rounded-xl sm:rounded-2xl">
                <div className="relative aspect-[4/3] w-full bg-surface-muted sm:aspect-auto sm:h-36">
                  {p.thumbnailUrl ? (
                    <Image
                      src={p.thumbnailUrl}
                      alt={p.name}
                      fill
                      sizes="(max-width: 640px) 50vw, 33vw"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <ImageOff className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                  )}
                  <span className="absolute right-2 top-2 sm:right-3 sm:top-3">
                    <PitchStatusBadge
                      status={p.status}
                      className="px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-xs"
                    />
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:gap-2 sm:p-4">
                  <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground sm:line-clamp-1 sm:text-base">
                    {p.name}
                  </h3>
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground sm:gap-1.5 sm:text-sm">
                    <MapPin className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    <span className="line-clamp-1">{p.address}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="w-fit rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium sm:px-2.5 sm:text-xs">
                      {PITCH_TYPE_LABEL[p.pitchType] ?? p.pitchType}
                    </span>
                    {scope === "admin" && p.ownerId != null && (
                      <span className="w-fit rounded-full bg-primary-soft/70 px-2 py-0.5 text-[10px] font-medium text-primary sm:px-2.5 sm:text-xs">
                        Chủ sân #{p.ownerId}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex flex-col gap-2 border-t border-border pt-2.5 sm:pt-3">
                    <span className="whitespace-nowrap text-sm font-bold text-primary sm:text-base">
                      {formatCurrency(p.pricePerHour)}
                      <span className="text-[10px] font-medium text-muted-foreground sm:text-xs">/giờ</span>
                    </span>

                    {/* Mobile: 2 nút Sửa + Xóa hàng 1, Bảo trì/Mở lại hàng 2; PC: cả 3 nút gọn 1 hàng */}
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-1.5">
                      <div className="grid grid-cols-2 gap-1.5 sm:contents">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full gap-1 whitespace-nowrap px-1.5 text-[11px] sm:flex-1 sm:gap-1.5 sm:px-2.5 sm:text-xs"
                          onClick={() => setEditingPitch(p)}
                        >
                          <Pencil className="h-3.5 w-3.5 shrink-0" /> Sửa
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full gap-1 whitespace-nowrap border-danger/30 px-1.5 text-[11px] text-danger hover:border-danger hover:bg-danger-soft sm:order-3 sm:w-9 sm:shrink-0 sm:px-0"
                          aria-label={`Xóa sân ${p.name}`}
                          title="Xóa sân"
                          onClick={() => setDeletingPitch(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="sm:hidden">Xóa</span>
                        </Button>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-1 whitespace-nowrap px-2 text-[11px] sm:order-2 sm:flex-1 sm:gap-1.5 sm:px-2.5 sm:text-xs"
                        loading={togglingId === p.id}
                        onClick={() => toggleStatus(p)}
                      >
                        {p.status === "hoat_dong" ? (
                          <>
                            <Wrench className="h-3.5 w-3.5 shrink-0" /> Bảo trì
                          </>
                        ) : (
                          <>
                            <Power className="h-3.5 w-3.5 shrink-0" /> Mở lại
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
            </div>
          )}
        </>
      )}

      <CreatePitchModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          load();
        }}
      />

      <EditPitchModal
        pitch={editingPitch}
        onClose={() => setEditingPitch(null)}
        onUpdated={(updated) => {
          setPitches((list) => list.map((x) => (x.id === updated.id ? updated : x)));
          setEditingPitch(null);
        }}
      />

      <ConfirmDialog
        open={deletingPitch !== null}
        title="Xóa sân bóng?"
        message={
          deletingPitch
            ? `Bạn có chắc chắn muốn xóa sân “${deletingPitch.name}” (#${deletingPitch.id})? Thao tác này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa sân"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingPitch(null)}
      />
    </div>
  );
}
