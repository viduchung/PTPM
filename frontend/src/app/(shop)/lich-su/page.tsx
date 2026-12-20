"use client";

import { CalendarDays, Clock, MapPin, Ticket } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { BookingStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, SkeletonRow } from "@/components/ui/States";
import { getMyBookings } from "@/lib/services/bookings";
import { listPitches } from "@/lib/services/pitches";
import { formatCurrency } from "@/lib/utils/currency";
import type { BookingDto, BookingStatus } from "@/lib/types";

const TABS: { value: "ALL" | BookingStatus; label: string }[] = [
  { value: "ALL", label: "Tất cả" },
  { value: "cho_duyet", label: "Chờ duyệt" },
  { value: "da_duyet", label: "Đã duyệt" },
  { value: "tu_choi", label: "Đã từ chối" },
];

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
}
function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function HistoryContent() {
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [pitchNames, setPitchNames] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"ALL" | BookingStatus>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [myBookings, pitches] = await Promise.all([getMyBookings(), listPitches().catch(() => [])]);
      setBookings(myBookings);
      setPitchNames(Object.fromEntries(pitches.map((p) => [p.id, p.name])));
    } catch {
      setLoadError("Không thể tải lịch sử đặt sân.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (tab === "ALL" ? bookings : bookings.filter((b) => b.status === tab)),
    [bookings, tab]
  );

  return (
    <div className="container-page max-w-4xl py-8">
      <PageHeader
        title="Lịch sử đặt sân"
        description="Toàn bộ các đơn đặt sân của bạn được lưu tại đây."
        breadcrumbs={[{ label: "Trang chủ", href: "/" }, { label: "Lịch sử đặt sân" }]}
      />

      <div className="no-scrollbar mb-5 flex w-full overflow-x-auto rounded-xl border border-border bg-surface p-1 shadow-xs sm:inline-flex sm:w-auto">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-all sm:px-4 ${
              tab === t.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={tab === "ALL" ? "Bạn chưa đặt sân nào" : "Không có đơn nào trong mục này"}
          description="Hãy tìm và đặt sân bóng đầu tiên của bạn."
          action={
            <Link href="/">
              <Button size="sm">Tìm sân ngay</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => (
            <Card key={b.id} className="overflow-hidden" interactive>
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/san/${b.pitchId}`}
                      className="flex items-center gap-1.5 font-semibold text-foreground transition-colors hover:text-primary"
                    >
                      <MapPin className="h-4 w-4 text-primary" />
                      {pitchNames[b.pitchId] ?? `Sân #${b.pitchId}`}
                    </Link>
                    <BookingStatusBadge status={b.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {formatDate(b.startTime)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTime(b.startTime)} - {formatTime(b.endTime)}
                    </span>
                    <span className="font-semibold text-primary">{formatCurrency(b.totalPrice)}</span>
                  </div>

                  <p className="text-xs text-muted-foreground">Mã đơn: #{b.id}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HistoryPage() {
  return (
    <RoleGuard role="user">
      <HistoryContent />
    </RoleGuard>
  );
}
