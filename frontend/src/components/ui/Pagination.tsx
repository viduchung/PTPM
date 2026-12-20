"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** Sinh dãy số trang có dấu "..." khi quá nhiều trang: 1 … 4 5 6 … 20 */
function pageWindow(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);

  const items = new Set<number>([0, total - 1, current]);
  if (current - 1 > 0) items.add(current - 1);
  if (current + 1 < total - 1) items.add(current + 1);
  if (current <= 2) [1, 2, 3].forEach((i) => i < total - 1 && items.add(i));
  if (current >= total - 3) [total - 4, total - 3, total - 2].forEach((i) => i > 0 && items.add(i));

  const sorted = [...items].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - (sorted[i - 1] as number) > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

/** Phân trang dùng chung. `page` tính từ 0 để khớp với PageResponse của backend. */
export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const btnBase =
    "inline-flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg border px-3 text-sm font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Phân trang">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 0}
        className={`${btnBase} border-border bg-surface text-foreground hover:border-primary hover:text-primary`}
        aria-label="Trang trước"
      >
        <ChevronLeft className="h-4 w-4" />
        <span className="ml-1 hidden sm:inline">Trước</span>
      </button>

      {pageWindow(page, totalPages).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className="px-1.5 text-muted-foreground">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={item === page ? "page" : undefined}
            className={`${btnBase} ${
              item === page
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-surface text-foreground hover:border-primary hover:text-primary"
            }`}
          >
            {item + 1}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages - 1}
        className={`${btnBase} border-border bg-surface text-foreground hover:border-primary hover:text-primary`}
        aria-label="Trang sau"
      >
        <span className="mr-1 hidden sm:inline">Sau</span>
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
