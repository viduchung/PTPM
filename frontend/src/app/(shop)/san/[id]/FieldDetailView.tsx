"use client";

import { CalendarDays, Check, ChevronDown, Clock, Copy, ImageOff, MapPin, Navigation, Phone, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { todayIso } from "@/lib/utils/date";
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

function currentVnHour(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  return Number(parts.find((p) => p.type === "hour")?.value ?? new Date().getHours());
}

function nextDateIso(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00+07:00`);
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `fe-${crypto.randomUUID()}`;
  }
  return `fe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  if (digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  return phone;
}

function getInitialSlot() {
  const today = todayIso();
  const nowHour = currentVnHour();
  if (nowHour >= CLOSE_HOUR - 1) {
    return { date: nextDateIso(today), start: 18, end: 20 };
  }
  const start = Math.max(OPEN_HOUR, nowHour + 1);
  const defaultStart = start < 18 ? 18 : start;
  const defaultEnd = Math.min(defaultStart + 2, CLOSE_HOUR);
  return { date: today, start: defaultStart, end: Math.max(defaultStart + 1, defaultEnd) };
}

export function FieldDetailView({ fieldId }: { fieldId: number }) {
  const { user } = useAuth();
  const { info, success, error: toastError } = useToast();
  const router = useRouter();

  const [pitch, setPitch] = useState<PitchDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [initialSlot] = useState(getInitialSlot);
  const [date, setDate] = useState(initialSlot.date);
  const [startHour, setStartHour] = useState(initialSlot.start);
  const [endHour, setEndHour] = useState(initialSlot.end);
  const [submitting, setSubmitting] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Giữ nguyên Idempotency-Key cho cùng một khung giờ đặt để chống tạo trùng khi bấm đúp/retry (TH9-10 KB5).
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const isInvalidId = !Number.isInteger(fieldId) || fieldId <= 0;

  const loadPitch = useCallback(async () => {
    if (isInvalidId) {
      setError("Mã sân không hợp lệ.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setPitch(await getPitch(fieldId));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Không thể tải thông tin sân.");
    } finally {
      setLoading(false);
    }
  }, [fieldId, isInvalidId]);

  useEffect(() => {
    loadPitch();
  }, [loadPitch]);

  const minStartHour = useMemo(() => {
    if (date !== todayIso()) return OPEN_HOUR;
    return Math.max(OPEN_HOUR, currentVnHour() + 1);
  }, [date]);

  const availableStartHours = useMemo(
    () => HOURS.filter((h) => h >= minStartHour && h < CLOSE_HOUR),
    [minStartHour]
  );

  const effectiveStartHour =
    availableStartHours.length === 0
      ? startHour
      : availableStartHours.includes(startHour)
        ? startHour
        : availableStartHours[0];

  const effectiveEndHour = endHour > effectiveStartHour ? endHour : Math.min(effectiveStartHour + 1, CLOSE_HOUR);

  const hours = availableStartHours.length === 0 ? 0 : Math.max(0, effectiveEndHour - effectiveStartHour);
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
    if (availableStartHours.length === 0) {
      toastError("Hôm nay đã hết khung giờ trống. Vui lòng chọn ngày khác.");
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

    const startTime = `${date}T${pad(effectiveStartHour)}:00:00`;
    const endTime = `${date}T${pad(effectiveEndHour)}:00:00`;
    const signature = `${pitch.id}|${startTime}|${endTime}`;
    if (!idempotencyRef.current || idempotencyRef.current.signature !== signature) {
      idempotencyRef.current = { signature, key: generateIdempotencyKey() };
    }

    setSubmitting(true);
    try {
      await createBooking({ pitchId: pitch.id, startTime, endTime }, idempotencyRef.current.key);
      idempotencyRef.current = null;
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
        <ErrorState
          message={error ?? "Không tìm thấy sân"}
          onRetry={isInvalidId ? undefined : loadPitch}
        />
        {isInvalidId && (
          <div className="mt-4 flex justify-center">
            <Button variant="outline" onClick={() => router.push("/")}>
              Về trang chủ
            </Button>
          </div>
        )}
      </div>
    );

  const ownerPhone = pitch.ownerPhone?.trim() || null;
  const telHref = ownerPhone ? `tel:${ownerPhone.replace(/\s+/g, "")}` : null;

  const copyOwnerPhone = async () => {
    if (!ownerPhone) return;
    try {
      await navigator.clipboard.writeText(ownerPhone);
      setCopiedPhone(true);
      success(`Đã chép SĐT chủ sân: ${ownerPhone}`);
      window.setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      info(`SĐT chủ sân: ${ownerPhone}`);
    }
  };

  // Khách chưa đăng nhập VẪN bấm được nút để chuyển sang /dang-nhap; chỉ khóa khi bảo trì, sai role hoặc hết giờ.
  const buttonDisabled =
    pitch.status === "bao_tri" ||
    (user !== null && user.role !== "user") ||
    (user?.role === "user" && (hours <= 0 || availableStartHours.length === 0));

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
            <Image
              src={pitch.thumbnailUrl}
              alt={pitch.name}
              fill
              loading="eager"
              className="object-cover"
              sizes="100vw"
              unoptimized
            />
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
                    <td className="w-32 whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:w-44 sm:px-5">
                      Loại sân
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-foreground sm:px-5">
                      {PITCH_TYPE_LABEL[pitch.pitchType] ?? pitch.pitchType}
                    </td>
                  </tr>
                  <tr>
                    <td className="w-32 whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:w-44 sm:px-5">
                      Đơn giá thuê
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-primary sm:px-5">
                      {formatCurrency(pitch.pricePerHour)}/giờ
                    </td>
                  </tr>
                  <tr>
                    <td className="w-32 whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:w-44 sm:px-5">
                      Địa chỉ
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-foreground sm:px-5">{pitch.address}</td>
                  </tr>
                  <tr>
                    <td className="w-32 whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:w-44 sm:px-5">
                      Trạng thái
                    </td>
                    <td className="px-4 py-3.5 text-right sm:px-5">
                      <span className="inline-flex justify-end">
                        <PitchStatusBadge status={pitch.status} />
                      </span>
                    </td>
                  </tr>
                  {ownerPhone && telHref && (
                    <tr>
                      <td className="w-32 whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:w-44 sm:px-5">
                        SĐT chủ sân
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                        <a
                          href={telHref}
                          className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          {formatPhoneDisplay(ownerPhone)}
                        </a>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Card>
          </section>

          {(ownerPhone || pitch.googleMapUrl) && (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              {ownerPhone && telHref && (
                <div className="flex items-center gap-2 sm:contents">
                  <a
                    href={telHref}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover hover:shadow-md sm:flex-none sm:px-4"
                  >
                    <Phone className="h-4 w-4 shrink-0" />
                    <span className="sm:hidden">Gọi {formatPhoneDisplay(ownerPhone)}</span>
                    <span className="hidden sm:inline">Gọi chủ sân: {formatPhoneDisplay(ownerPhone)}</span>
                  </a>
                  <button
                    type="button"
                    onClick={copyOwnerPhone}
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-surface px-3.5 text-sm font-semibold text-foreground shadow-xs transition-colors hover:border-primary hover:text-primary"
                    aria-label="Sao chép số điện thoại chủ sân"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="h-4 w-4 text-primary" />
                        <span>Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-muted-foreground" />
                        <span>Chép SĐT</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {pitch.googleMapUrl && (
                <a
                  href={pitch.googleMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-primary shadow-xs transition-colors hover:border-primary sm:w-auto"
                >
                  <Navigation className="h-4 w-4 shrink-0" /> Chỉ đường trên Google Maps
                </a>
              )}
            </div>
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
                  <div className="relative">
                    <select
                      id="start-hour"
                      value={effectiveStartHour}
                      disabled={availableStartHours.length === 0}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setStartHour(v);
                        if (effectiveEndHour <= v) setEndHour(Math.min(v + 1, CLOSE_HOUR));
                      }}
                      className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface pl-3 pr-9 text-sm shadow-xs transition-colors hover:border-border-strong focus:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/12 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {availableStartHours.length === 0 ? (
                        <option value="">Hết giờ hôm nay</option>
                      ) : (
                        availableStartHours.map((h) => (
                          <option key={h} value={h}>
                            {pad(h)}:00
                          </option>
                        ))
                      )}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="end-hour" className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Clock className="h-4 w-4 text-primary" /> Giờ kết thúc
                  </label>
                  <div className="relative">
                    <select
                      id="end-hour"
                      value={effectiveEndHour}
                      disabled={availableStartHours.length === 0}
                      onChange={(e) => setEndHour(Number(e.target.value))}
                      className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface pl-3 pr-9 text-sm shadow-xs transition-colors hover:border-border-strong focus:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/12 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {HOURS.filter((h) => h > effectiveStartHour).map((h) => (
                        <option key={h} value={h}>
                          {pad(h)}:00
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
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

              <Button size="lg" fullWidth loading={submitting} disabled={buttonDisabled} onClick={handleBook}>
                {pitch.status === "bao_tri"
                  ? "Sân đang bảo trì"
                  : !user
                    ? "Đăng nhập để đặt sân"
                    : user.role !== "user"
                      ? "Chỉ khách hàng mới đặt được"
                      : availableStartHours.length === 0
                        ? "Hết khung giờ hôm nay"
                        : "Đặt sân ngay"}
              </Button>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Đơn đặt sẽ ở trạng thái “Chờ duyệt” cho tới khi chủ sân xác nhận. Giá cuối do hệ thống tính lại theo
                số giờ thực tế.
              </p>

              {ownerPhone && telHref && (
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3.5 text-xs">
                  <span className="text-muted-foreground">Cần hỏi sân gấp?</span>
                  <a
                    href={telHref}
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    {formatPhoneDisplay(ownerPhone)}
                  </a>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
