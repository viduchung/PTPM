"use client";

import { BadgeCheck, Filter, Search, Store, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FieldCard } from "@/components/field/FieldCard";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, SkeletonCard } from "@/components/ui/States";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { listPitches } from "@/lib/services/pitches";
import type { PitchDto, PitchStatus, PitchType } from "@/lib/types";

const PITCH_TYPES: { value: PitchType; label: string }[] = [
  { value: "san_5", label: "Sân 5 người" },
  { value: "san_7", label: "Sân 7 người" },
  { value: "san_10", label: "Sân 10 người" },
];

const STATUS_OPTIONS: { value: PitchStatus; label: string }[] = [
  { value: "hoat_dong", label: "Đang hoạt động" },
  { value: "bao_tri", label: "Bảo trì" },
];

const PAGE_SIZE = 12;

export default function HomePage() {
  const [pitchType, setPitchType] = useState<"" | PitchType>("");
  const [status, setStatus] = useState<"" | PitchStatus>("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const debouncedKeyword = useDebouncedValue(keyword);

  const [items, setItems] = useState<PitchDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPitches({
        pitchType: pitchType || undefined,
        status: status || undefined,
      });
      setItems(result);
    } catch {
      setError("Không thể tải danh sách sân. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [pitchType, status]);

  useEffect(() => {
    load();
  }, [load]);

  // Backend chua ho tro tim theo ten -> loc phia client tren ket qua da tai.
  const visible = useMemo(() => {
    const kw = debouncedKeyword.trim().toLowerCase();
    if (!kw) return items;
    return items.filter(
      (p) => p.name.toLowerCase().includes(kw) || p.address.toLowerCase().includes(kw)
    );
  }, [items, debouncedKeyword]);

  const totalPages = Math.ceil(visible.length / PAGE_SIZE);
  const safePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
  const pagedItems = useMemo(
    () => visible.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [visible, safePage]
  );

  const clearAll = () => {
    setPitchType("");
    setStatus("");
    setKeyword("");
    setPage(0);
  };

  const activeFilters: { label: string; clear: () => void }[] = [
    pitchType && {
      label: PITCH_TYPES.find((t) => t.value === pitchType)?.label ?? pitchType,
      clear: () => {
        setPitchType("");
        setPage(0);
      },
    },
    status && {
      label: STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status,
      clear: () => {
        setStatus("");
        setPage(0);
      },
    },
    keyword.trim() && {
      label: `“${keyword.trim()}”`,
      clear: () => {
        setKeyword("");
        setPage(0);
      },
    },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  return (
    <>
      {/* ============================== Hero ============================== */}
      <section className="brand-gradient relative overflow-hidden">
        <div className="pitch-pattern absolute inset-0" aria-hidden />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="container-page relative py-14 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-inset ring-white/25 backdrop-blur">
              <BadgeCheck className="h-3.5 w-3.5" />
              Đặt sân bóng trực tuyến · PitchOS
            </span>
            <h1 className="mt-5 text-3xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-5xl">
              Tìm và đặt sân bóng đá
              <br className="hidden sm:block" /> nhanh chóng, dễ dàng
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/85 sm:text-base">
              Xem danh sách sân, chọn khung giờ và gửi yêu cầu đặt sân chỉ trong vài bước. Chủ sân duyệt đơn và
              quản lý trạng thái sân ngay trên hệ thống.
            </p>
          </div>

          <div className="mt-9 rounded-2xl border border-white/20 bg-surface/95 p-4 shadow-xl backdrop-blur-xl sm:p-5">
            <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr]">
              <Input
                label="Tìm theo tên / địa chỉ"
                leadingIcon={<Search />}
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(0);
                }}
                placeholder="VD: Hàng Đẫy, Đống Đa..."
              />
              <Select
                label="Loại sân"
                leadingIcon={<Trophy />}
                value={pitchType}
                onChange={(e) => {
                  setPitchType(e.target.value as PitchType | "");
                  setPage(0);
                }}
              >
                <option value="">Tất cả loại sân</option>
                {PITCH_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
              <Select
                label="Trạng thái"
                leadingIcon={<Filter />}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as PitchStatus | "");
                  setPage(0);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </section>

      {/* ================================ Kết quả ================================= */}
      <section className="container-page scroll-mt-20 py-10 sm:py-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Danh sách sân bóng</h2>
          {!loading && !error && (
            <p className="text-sm text-muted-foreground">
              Tìm thấy <span className="font-semibold text-foreground">{visible.length}</span> sân
            </p>
          )}
        </div>

        {activeFilters.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeFilters.map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={f.clear}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                {f.label}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAll}
              className="cursor-pointer text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-danger hover:underline"
            >
              Xóa tất cả
            </button>
          </div>
        )}

        <div className="mt-5">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Không tìm thấy sân phù hợp"
              description="Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm."
              action={
                <Button variant="outline" size="sm" onClick={clearAll}>
                  Xóa tất cả bộ lọc
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {pagedItems.map((pitch, idx) => (
                  <FieldCard key={pitch.id} pitch={pitch} priority={safePage === 0 && idx < 4} />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="mt-8">
                  <Pagination
                    page={safePage}
                    totalPages={totalPages}
                    onChange={(nextPage) => {
                      setPage(nextPage);
                      window.scrollTo({ top: 360, behavior: "smooth" });
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ============================== Kêu gọi chủ sân =========================== */}
      <section className="container-page pb-14">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-8 shadow-sm sm:p-12">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary-soft blur-3xl" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">
                <Store className="h-3.5 w-3.5" /> Dành cho chủ sân
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Đăng sân và quản lý trạng thái sân của bạn
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Tạo tài khoản chủ sân để thêm sân mới, đổi trạng thái hoạt động / bảo trì và duyệt đơn đặt.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row lg:flex-col">
              <Link href="/dang-ky">
                <Button size="lg" fullWidth className="sm:w-52">
                  Đăng ký tài khoản
                </Button>
              </Link>
              <Link href="/dang-nhap">
                <Button size="lg" variant="outline" fullWidth className="sm:w-52">
                  Đã có tài khoản
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
