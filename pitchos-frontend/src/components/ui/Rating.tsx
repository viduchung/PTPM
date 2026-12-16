import { Star } from "lucide-react";

const SIZE_CLASSES = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-5 w-5",
} as const;

/** Dãy 5 ngôi sao thể hiện điểm đánh giá (chỉ để đọc). */
export function StarRating({
  value,
  size = "md",
  showValue = false,
  count,
}: {
  value: number | null | undefined;
  size?: keyof typeof SIZE_CLASSES;
  /** Hiện thêm con số điểm bên cạnh dãy sao. */
  showValue?: boolean;
  /** Số lượt đánh giá, hiện trong ngoặc nếu có. */
  count?: number;
}) {
  const rating = value ?? 0;
  const cls = SIZE_CLASSES[size];

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex items-center gap-0.5" aria-hidden>
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`${cls} ${
              i < Math.round(rating) ? "fill-accent text-accent" : "fill-transparent text-border-strong"
            }`}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-sm font-semibold text-foreground">
          {rating.toFixed(1)}
          {count !== undefined && (
            <span className="ml-1 font-normal text-muted-foreground">({count})</span>
          )}
        </span>
      )}
      <span className="sr-only">{`Đánh giá ${rating.toFixed(1)} trên 5`}</span>
    </span>
  );
}

/** Huy hiệu điểm đánh giá gọn, dùng trên ảnh thẻ sân. */
export function RatingPill({ value, className = "" }: { value: number | null | undefined; className?: string }) {
  const rating = value ?? 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-surface/95 px-2 py-1 text-xs font-bold text-foreground shadow-sm backdrop-blur ${className}`}
    >
      <Star className="h-3.5 w-3.5 fill-accent text-accent" />
      {rating > 0 ? rating.toFixed(1) : "Mới"}
    </span>
  );
}
