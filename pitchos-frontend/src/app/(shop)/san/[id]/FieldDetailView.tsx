"use client";

import { CalendarDays, Clock, ImageOff, MapPin, Navigation, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, PitchStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { ShareButtons } from "@/components/ShareButtons";
import { getPitch } from "@/lib/services/pitches";
import { createBooking } from "@/lib/services/bookings";
import { ApiClientError } from "@/lib/apiClient";
import { formatCurrency } from "@/lib/utils/currency";
import type { PitchDto } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

const PITCH_TYPE_LABEL: Record<string, string> = {
  san_5: "Sân 5 người",
  san_7: "Sân 7 người",
  san_10: "Sân 10 người",
};

// Khung gio mo cua gia dinh: 6h - 23h.
const OPEN_HOUR = 6;
const CLOSE_HOUR = 23;
const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function FieldDetailView({ fieldId }: { fieldId: number }) {
  const { user } = useAuth();
  const { info, success, error: toastError } = useToast();
  const router = useRouter();

  const [pitch, setPitch] = useState<PitchDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [date, setDate] = useState(todayIso());
  const [startHour, setStartHour] = useState(18);
  const [endHour, setEndHour] = useState(20);
  const [submitting, setSubmitting] = useState(false);

  const loadPitch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPitch(await getPitch(fieldId));
    } catch {
      setError("Không thể tải thông tin sân.");
    } finally {
      setLoading(false);
    }
  }, [fieldId]);

  useEffect(() => {
    loadPitch();
  }, [loadPitch]);

  const hours = Math.max(0, endHour - startHour);
  const estimatedPrice = useMemo(() => (pitch ? pitch.pricePerHour * hours : 0), [pitch, hours]);

  const handleBook = async () => {
    if (!pitch) return;
    if (!user) {
      info("Vui lòng đăng nhập để đặt sân.");
      router.push("/dang-nhap");
      return;
    }
    if (user.role !== "user") {
      info("Chỉ tài khoản khách hàng mới có thể đặt sân.");
      return;
    }
    if (hours <= 0) {
      toastError("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }
    if (pitch.status === "bao_tri") {
      toastError("Sân đang bảo trì, không thể đặt.");
      return;
    }
    setSubmitting(true);
    try {
      await createBooking({
        pitchId: pitch.id,
        startTime: `${date}T${pad(startHour)}:00:00`,
        endTime: `${date}T${pad(endHour)}:00:00`,
      });
      success("Đặt sân thành công! Đơn đang chờ chủ sân duyệt.");
      router.push("/lich-su");
    } catch (err) {
      if (err instanceof ApiClientError) {
        toastError(err.message);
      } else {
        toastError("Không thể đặt sân. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner label="Đang tải thông tin sân..." />;
  if (error || !pitch)
    return (
      <div className="container-page py-10">
        <ErrorState message={error ?? "Không tìm thấy sân"} onRetry={loadPitch} />
      </div>
    );

  const bookable = user?.role === "user" && pitch.status === "hoat_dong";

  return (
    <div className="container-page py-6 pb-10">
      <Breadcrumbs
        items={[
          { label: "Trang chủ", href: "/" },
          { label: pitch.name },
        ]}
      />

      {/* ------------------------------- Tiêu đề sân ------------------------------ */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone="primary">{PITCH_TYPE_LABEL[pitch.pitchType] ?? pitch.pitchType}</Badge>
            <PitchStatusBadge status={pitch.status} />
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{pitch.name}</h1>
          <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            {pitch.address}
          </p>
          <ShareButtons title={pitch.name} text={`${pitch.name} - ${pitch.address}`} />
        </div>
        <div className="hidden shrink-0 rounded-2xl border border-border bg-surface px-5 py-3 text-right shadow-sm sm:block">
          <p className="text-xs font-medium text-muted-foreground">Đơn giá</p>
          <p className="text-2xl font-bold tracking-tight text-primary">
            {formatCurrency(pitch.pricePerHour)}
            <span className="text-sm font-medium text-muted-foreground">/giờ</span>
          </p>
        </div>
      </div>

      {/* --------------------------------- Ảnh sân -------------------------------- */}
      <div className="mt-5 overflow-hidden rounded-2xl">
        {pitch.thumbnailUrl ? (
          <div className="relative h-56 w-full bg-surface-muted sm:h-[380px]">
            <Image src={pitch.thumbnailUrl} alt={pitch.name} fill className="object-cover" sizes="100vw" unoptimized />
          </div>
        ) : (
          <div className="flex h-56 flex-col items-center justify-center gap-2 bg-surface-muted text-muted-foreground sm:h-[380px]">
            <ImageOff className="h-7 w-7" />
            <span className="text-sm">Sân chưa có ảnh</span>
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* ------------------------------ Cột thông tin ---------------------------- */}
        <div className="space-y-6 lg:col-span-2">
          <section>
            <h2 className="mb-3 text-lg font-bold text-foreground">Thông tin sân</h2>
            <Card elevation="sm">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="px-5 py-3.5 text-muted-foreground">Loại sân</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-foreground">
                      {PITCH_TYPE_LABEL[pitch.pitchType] ?? pitch.pitchType}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 text-muted-foreground">Đơn giá thuê</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-primary">
                      {formatCurrency(pitch.pricePerHour)}/giờ
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 text-muted-foreground">Địa chỉ</td>
                    <td className="px-5 py-3.5 text-right font-medium text-foreground">{pitch.address}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 text-muted-foreground">Trạng thái</td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="inline-flex justify-end">
                        <PitchStatusBadge status={pitch.status} />
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </Card>
          </section>

          {pitch.googleMapUrl && (
            <a
              href={pitch.googleMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-primary shadow-xs transition-colors hover:border-primary"
            >
              <Navigation className="h-4 w-4" /> Chỉ đường trên Google Maps
            </a>
          )}
        </div>

        {/* ------------------------------- Cột đặt sân ----------------------------- */}
        <div className="lg:col-span-1">
          <Card id="dat-san" className="overflow-hidden lg:sticky lg:top-24" elevation="md">
            <div className="border-b border-border bg-surface-muted/60 px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">Đơn giá</p>
              <p className="text-2xl font-bold tracking-tight text-primary">
                {formatCurrency(pitch.pricePerHour)}
                <span className="text-sm font-medium text-muted-foreground">/giờ</span>
              </p>
            </div>

            <CardBody className="space-y-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="booking-date" className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <CalendarDays className="h-4 w-4 text-primary" /> Ngày thi đấu
                </label>
                <input
                  id="booking-date"
                  type="date"
                  min={todayIso()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-11 w-full cursor-pointer rounded-xl border border-border bg-surface px-3.5 text-sm shadow-xs transition-colors hover:border-border-strong focus:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/12"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="start-hour" className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Clock className="h-4 w-4 text-primary" /> Giờ bắt đầu
                  </label>
                  <select
                    id="start-hour"
                    value={startHour}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setStartHour(v);
                      if (endHour <= v) setEndHour(Math.min(v + 1, CLOSE_HOUR));
                    }}
                    className="h-11 w-full cursor-pointer rounded-xl border border-border bg-surface px-3 text-sm shadow-xs focus:border-primary focus-visible:outline-none"
                  >
                    {HOURS.filter((h) => h < CLOSE_HOUR).map((h) => (
                      <option key={h} value={h}>
                        {pad(h)}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="end-hour" className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Clock className="h-4 w-4 text-primary" /> Giờ kết thúc
                  </label>
                  <select
                    id="end-hour"
                    value={endHour}
                    onChange={(e) => setEndHour(Number(e.target.value))}
                    className="h-11 w-full cursor-pointer rounded-xl border border-border bg-surface px-3 text-sm shadow-xs focus:border-primary focus-visible:outline-none"
                  >
                    {HOURS.filter((h) => h > startHour).map((h) => (
                      <option key={h} value={h}>
                        {pad(h)}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-primary/20 bg-primary-soft/50 p-4 text-sm">
                <p className="flex justify-between">
                  <span className="text-muted-foreground">Số giờ</span>
                  <span className="font-semibold">{hours} giờ</span>
                </p>
                <p className="flex items-baseline justify-between border-t border-primary/20 pt-2">
                  <span className="font-medium">Tạm tính</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(estimatedPrice)}</span>
                </p>
              </div>

              <Button size="lg" fullWidth loading={submitting} disabled={!bookable || hours <= 0} onClick={handleBook}>
                {pitch.status === "bao_tri"
                  ? "Sân đang bảo trì"
                  : !user
                    ? "Đăng nhập để đặt sân"
                    : user.role !== "user"
                      ? "Chỉ khách hàng mới đặt được"
                      : "Đặt sân ngay"}
              </Button>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Đơn đặt sẽ ở trạng thái “Chờ duyệt” cho tới khi chủ sân xác nhận. Giá cuối do hệ thống tính lại theo
                số giờ thực tế.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
