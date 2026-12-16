"use client";

import { ImageOff, MapPin, MapPinned, Plus, Power, Wrench } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { CreatePitchModal } from "@/components/pitch/CreatePitchModal";
import { PitchStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui/States";
import { listPitches, updatePitchStatus } from "@/lib/services/pitches";
import { formatCurrency } from "@/lib/utils/currency";
import { ApiClientError } from "@/lib/apiClient";
import { useToast } from "@/context/ToastContext";
import type { PitchDto } from "@/lib/types";

const PITCH_TYPE_LABEL: Record<string, string> = {
  san_5: "Sân 5 người",
  san_7: "Sân 7 người",
  san_10: "Sân 10 người",
};

/** Quản lý sân dùng chung cho chủ sân và admin: xem danh sách, đăng sân mới, đổi trạng thái. */
export function PitchManager({ description }: { description?: string }) {
  const { success, error } = useToast();
  const [pitches, setPitches] = useState<PitchDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPitches(await listPitches());
    } catch {
      setLoadError("Không thể tải danh sách sân.");
    } finally {
      setLoading(false);
    }
  }, []);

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

  return (
    <div>
      <PageHeader
        title="Quản lý sân"
        description={description ?? `Có ${pitches.length} sân trong hệ thống.`}
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Đăng sân mới
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : pitches.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title="Chưa có sân nào"
          description="Đăng sân đầu tiên để bắt đầu nhận đơn đặt."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Đăng sân mới
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {pitches.map((p) => (
            <Card key={p.id} className="flex flex-col overflow-hidden">
              <div className="relative h-36 w-full bg-surface-muted">
                {p.thumbnailUrl ? (
                  <Image src={p.thumbnailUrl} alt={p.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ImageOff className="h-6 w-6" />
                  </div>
                )}
                <span className="absolute right-3 top-3">
                  <PitchStatusBadge status={p.status} />
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2 p-4">
                <h3 className="line-clamp-1 font-semibold text-foreground">{p.name}</h3>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="line-clamp-1">{p.address}</span>
                </p>
                <span className="w-fit rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium">
                  {PITCH_TYPE_LABEL[p.pitchType] ?? p.pitchType}
                </span>

                <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                  <span className="font-bold text-primary">
                    {formatCurrency(p.pricePerHour)}
                    <span className="text-xs font-medium text-muted-foreground">/giờ</span>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={togglingId === p.id}
                    onClick={() => toggleStatus(p)}
                  >
                    {p.status === "hoat_dong" ? (
                      <>
                        <Wrench className="h-4 w-4" /> Bảo trì
                      </>
                    ) : (
                      <>
                        <Power className="h-4 w-4" /> Mở lại
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <CreatePitchModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          load();
        }}
      />
    </div>
  );
}
