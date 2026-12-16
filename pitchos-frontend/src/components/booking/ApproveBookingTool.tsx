"use client";

import { Check, Info, X } from "lucide-react";
import { useState } from "react";
import { BookingStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { updateBookingStatus } from "@/lib/services/bookings";
import { ApiClientError } from "@/lib/apiClient";
import { useToast } from "@/context/ToastContext";
import type { BookingDto, BookingStatus } from "@/lib/types";

function formatRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${s.toLocaleDateString("vi-VN")} · ${hhmm(s)} - ${hhmm(e)}`;
}

/**
 * Duyệt đơn theo MÃ ĐƠN. Backend hiện không có API liệt kê đơn cho chủ sân/admin
 * (chỉ có /my-bookings cho chính chủ tài khoản và PATCH /bookings/{id}/status),
 * nên màn này nhận mã đơn rồi duyệt / từ chối trực tiếp.
 */
export function ApproveBookingTool() {
  const { success, error } = useToast();
  const [bookingId, setBookingId] = useState("");
  const [idError, setIdError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<BookingStatus | null>(null);
  const [lastResult, setLastResult] = useState<BookingDto | null>(null);

  const submit = async (status: BookingStatus) => {
    const id = Number(bookingId.trim());
    if (!bookingId.trim() || Number.isNaN(id) || id <= 0) {
      setIdError("Nhập mã đơn hợp lệ (số nguyên dương).");
      return;
    }
    setIdError(null);
    setProcessing(status);
    try {
      const updated = await updateBookingStatus(id, status);
      setLastResult(updated);
      success(status === "da_duyet" ? "Đã duyệt đơn." : "Đã từ chối đơn.");
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể cập nhật đơn.");
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Duyệt đơn đặt sân" description="Nhập mã đơn rồi duyệt hoặc từ chối." />

      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-info/25 bg-info-soft px-3.5 py-3 text-sm text-info">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Khách hàng xem mã đơn trong mục “Lịch sử đặt sân”. Duyệt đơn chuyển trạng thái sang “Đã duyệt”; từ chối sẽ
            nhả lại khung giờ để người khác đặt.
          </div>

          <Input
            label="Mã đơn đặt sân"
            type="number"
            value={bookingId}
            onChange={(e) => setBookingId(e.target.value)}
            error={idError ?? undefined}
            placeholder="VD: 12"
          />

          <div className="flex gap-3">
            <Button
              fullWidth
              loading={processing === "da_duyet"}
              disabled={processing !== null}
              onClick={() => submit("da_duyet")}
            >
              <Check className="h-4 w-4" /> Duyệt đơn
            </Button>
            <Button
              variant="danger"
              fullWidth
              loading={processing === "tu_choi"}
              disabled={processing !== null}
              onClick={() => submit("tu_choi")}
            >
              <X className="h-4 w-4" /> Từ chối
            </Button>
          </div>

          {lastResult && (
            <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">Đơn #{lastResult.id}</span>
                <BookingStatusBadge status={lastResult.status} />
              </div>
              <p className="text-muted-foreground">Sân #{lastResult.pitchId}</p>
              <p className="text-muted-foreground">{formatRange(lastResult.startTime, lastResult.endTime)}</p>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
