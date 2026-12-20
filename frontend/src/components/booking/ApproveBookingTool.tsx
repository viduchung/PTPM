"use client";

import { CalendarDays, Check, Clock, Hash, MapPin, RefreshCw, Search, Ticket, User, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookingStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, SkeletonRow } from "@/components/ui/States";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ApiClientError } from "@/lib/apiClient";
import { listBookings, updateBookingStatus } from "@/lib/services/bookings";
import { getMyPitches, listPitches } from "@/lib/services/pitches";
import { formatCurrency } from "@/lib/utils/currency";
import { useToast } from "@/context/ToastContext";
import type { BookingDto, BookingStatus } from "@/lib/types";

const PAGE_SIZE = 12;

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

interface ApproveBookingToolProps {
  scope?: "owner" | "admin";
  title?: string;
  description?: string;
}

/**
 * Màn duyệt đơn đặt sân đầy đủ cho Chủ sân và Admin:
 * - Hiển thị danh sách đơn thật (Chủ sân: đơn thuộc các sân của mình; Admin: toàn bộ đơn).
 * - Lọc trạng thái, tìm kiếm theo mã đơn / tên sân, duyệt / từ chối 1 chạm.
 * - Kèm ô xử lý nhanh theo mã đơn ở đầu trang (layout grid chuẩn PC + Mobile).
 */
export function ApproveBookingTool({
  scope = "admin",
  title = "Duyệt đơn đặt sân",
  description = "Xem danh sách đơn đặt sân và duyệt hoặc từ chối trực tiếp.",
}: ApproveBookingToolProps) {
  const { success, error } = useToast();

  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [pitchNames, setPitchNames] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<"ALL" | BookingStatus>("ALL");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const debouncedKeyword = useDebouncedValue(keyword);

  const [actionKey, setActionKey] = useState<string | null>(null);

  // Ô duyệt nhanh theo mã đơn
  const [quickId, setQuickId] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickProcessing, setQuickProcessing] = useState<BookingStatus | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (scope === "owner") {
        const myPitches = await getMyPitches();
        const nameMap = Object.fromEntries(myPitches.map((p) => [p.id, p.name]));
        setPitchNames(nameMap);
        if (myPitches.length === 0) {
          setBookings([]);
        } else {
          const data = await listBookings({ pitchIds: myPitches.map((p) => p.id) });
          setBookings(data);
        }
      } else {
        const [allBookings, allPitches] = await Promise.all([
          listBookings(),
          listPitches().catch(() => []),
        ]);
        setBookings(allBookings);
        setPitchNames(Object.fromEntries(allPitches.map((p) => [p.id, p.name])));
      }
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Không thể tải danh sách đơn đặt sân.");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { ALL: bookings.length, cho_duyet: 0, da_duyet: 0, tu_choi: 0 };
    for (const b of bookings) {
      c[b.status] += 1;
    }
    return c;
  }, [bookings]);

  const filtered = useMemo(() => {
    const kw = debouncedKeyword.trim().toLowerCase();
    return bookings.filter((b) => {
      if (tab !== "ALL" && b.status !== tab) return false;
      if (!kw) return true;
      const pitchName = (pitchNames[b.pitchId] ?? `sân #${b.pitchId}`).toLowerCase();
      return (
        String(b.id).includes(kw.replace(/^#/, "")) ||
        pitchName.includes(kw) ||
        String(b.userId).includes(kw)
      );
    });
  }, [bookings, pitchNames, tab, debouncedKeyword]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const safePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
  const pagedBookings = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleRowAction = async (bookingId: number, status: BookingStatus) => {
    const key = `${bookingId}:${status}`;
    setActionKey(key);
    try {
      const updated = await updateBookingStatus(bookingId, status);
      setBookings((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      success(status === "da_duyet" ? `Đã duyệt đơn #${bookingId}.` : `Đã từ chối đơn #${bookingId}.`);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể cập nhật trạng thái đơn.");
    } finally {
      setActionKey(null);
    }
  };

  const handleQuickAction = async (status: BookingStatus) => {
    const id = Number(quickId.trim());
    if (!quickId.trim() || !Number.isInteger(id) || id <= 0) {
      setQuickError("Nhập mã đơn hợp lệ (số nguyên dương).");
      return;
    }
    setQuickError(null);
    setQuickProcessing(status);
    try {
      const updated = await updateBookingStatus(id, status);
      setBookings((prev) => {
        const exists = prev.some((x) => x.id === updated.id);
        return exists ? prev.map((x) => (x.id === updated.id ? updated : x)) : [updated, ...prev];
      });
      setQuickId("");
      success(status === "da_duyet" ? `Đã duyệt đơn #${updated.id}.` : `Đã từ chối đơn #${updated.id}.`);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể cập nhật đơn.");
    } finally {
      setQuickProcessing(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        action={
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" /> Làm mới
          </Button>
        }
      />

      {/* Khối duyệt nhanh theo mã đơn — bố cục grid chặt chẽ, không bao giờ tràn nút */}
      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">Xử lý nhanh theo mã đơn</p>
            <p className="text-xs text-muted-foreground">
              Duyệt chuyển sang “Đã duyệt”; từ chối sẽ nhả lại khung giờ cho khách khác đặt.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]">
            <Input
              leadingIcon={<Hash />}
              type="number"
              min={1}
              value={quickId}
              onChange={(e) => {
                setQuickId(e.target.value);
                setQuickError(null);
              }}
              error={quickError ?? undefined}
              placeholder="Nhập mã đơn cần xử lý (VD: 1, 2...)"
              aria-label="Mã đơn đặt sân"
            />
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-start">
              <Button
                className="h-11 w-full sm:w-auto sm:px-5"
                loading={quickProcessing === "da_duyet"}
                disabled={quickProcessing !== null}
                onClick={() => handleQuickAction("da_duyet")}
              >
                <Check className="h-4 w-4" /> Duyệt đơn
              </Button>
              <Button
                variant="danger"
                className="h-11 w-full sm:w-auto sm:px-5"
                loading={quickProcessing === "tu_choi"}
                disabled={quickProcessing !== null}
                onClick={() => handleQuickAction("tu_choi")}
              >
                <X className="h-4 w-4" /> Từ chối
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Bộ lọc trạng thái & tìm kiếm */}
      <div className="space-y-3">
        <div className="no-scrollbar flex w-full overflow-x-auto rounded-xl border border-border bg-surface p-1 shadow-xs sm:inline-flex sm:w-auto">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setTab(t.value);
                setPage(0);
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-all sm:px-4 ${
                tab === t.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  tab === t.value ? "bg-white/20 text-white" : "bg-surface-muted text-muted-foreground"
                }`}
              >
                {counts[t.value]}
              </span>
            </button>
          ))}
        </div>

        <div className="max-w-md">
          <Input
            leadingIcon={<Search />}
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
            placeholder="Tìm theo mã đơn (#1), tên sân hoặc mã khách..."
            aria-label="Tìm đơn đặt sân"
          />
        </div>
      </div>

      {/* Danh sách đơn đặt */}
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
          title={bookings.length === 0 ? "Chưa có đơn đặt sân nào" : "Không tìm thấy đơn phù hợp"}
          description={
            bookings.length === 0
              ? "Khi khách hàng đặt sân, đơn mới ở trạng thái “Chờ duyệt” sẽ hiển thị ngay tại đây."
              : "Thử chuyển tab trạng thái khác hoặc xóa từ khóa tìm kiếm."
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {pagedBookings.map((b) => {
              const busyApprove = actionKey === `${b.id}:da_duyet`;
              const busyReject = actionKey === `${b.id}:tu_choi`;
              const isBusy = busyApprove || busyReject;
              return (
                <Card key={b.id} className="overflow-hidden">
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-bold text-foreground">
                          Đơn #{b.id}
                        </span>
                        <Link
                          href={`/san/${b.pitchId}`}
                          className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-foreground transition-colors hover:text-primary"
                        >
                          <MapPin className="h-4 w-4 shrink-0 text-primary" />
                          <span className="truncate">{pitchNames[b.pitchId] ?? `Sân #${b.pitchId}`}</span>
                        </Link>
                        <BookingStatusBadge status={b.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground sm:text-sm">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                          {formatDate(b.startTime)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {formatTime(b.startTime)} - {formatTime(b.endTime)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          Khách #{b.userId}
                        </span>
                        <span className="font-bold text-primary">{formatCurrency(b.totalPrice)}</span>
                      </div>
                    </div>

                    {b.status !== "tu_choi" && (
                      <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:items-center">
                        {b.status === "cho_duyet" && (
                          <Button
                            size="sm"
                            className="w-full sm:w-auto"
                            loading={busyApprove}
                            disabled={isBusy}
                            onClick={() => handleRowAction(b.id, "da_duyet")}
                          >
                            <Check className="h-4 w-4" /> Duyệt đơn
                          </Button>
                        )}
                        <Button
                          variant="danger"
                          size="sm"
                          className={b.status === "cho_duyet" ? "w-full sm:w-auto" : "col-span-2 w-full sm:w-auto"}
                          loading={busyReject}
                          disabled={isBusy}
                          onClick={() => handleRowAction(b.id, "tu_choi")}
                        >
                          <X className="h-4 w-4" /> Từ chối
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
          )}
        </>
      )}
    </div>
  );
}
