import Link from "next/link";

/**
 * Dấu hiệu thương hiệu: hình tròn gradient lồng quả bóng, kèm tên site.
 * Dùng chung ở header công khai, trang đăng nhập và sidebar quản trị.
 */
export function Logo({
  href = "/",
  showText = true,
  showTagline = true,
  onDark = false,
  size = "md",
}: {
  href?: string | null;
  showText?: boolean;
  /** Ẩn dòng mô tả phụ khi cần logo gọn trên mobile topbar. */
  showTagline?: boolean;
  /** Đặt true khi logo nằm trên nền tối/gradient để chữ chuyển sang màu trắng. */
  onDark?: boolean;
  size?: "sm" | "md";
}) {
  const mark = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const text = size === "sm" ? "text-[15px]" : "text-base";

  const content = (
    <span className="flex items-center gap-2.5">
      <span
        className={`brand-gradient flex ${mark} shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ring-inset ring-white/15`}
      >
        <BallIcon className="h-[18px] w-[18px] text-white" />
      </span>
      {showText && (
        <span className="flex flex-col leading-none">
          <span className={`${text} font-extrabold tracking-tight ${onDark ? "text-white" : "text-foreground"}`}>
            Pitch<span className={onDark ? "text-white/80" : "text-primary"}>OS</span>
          </span>
          {showTagline && (
            <span className={`mt-0.5 text-[10px] font-medium ${onDark ? "text-white/60" : "text-muted-foreground"}`}>
              Đặt sân nhanh · Không trùng lịch
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center rounded-lg" aria-label="PitchOS - Trang chủ">
      {content}
    </Link>
  );
}

/** Quả bóng đá vẽ bằng SVG (không phụ thuộc bộ icon nào). */
function BallIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 7.2l3.1 2.25-1.18 3.65h-3.84L8.9 9.45 12 7.2z"
        fill="currentColor"
        fillOpacity="0.95"
      />
      <path
        d="M12 2.75v4.45M4.2 9.6l4.7-.15M19.8 9.6l-4.7-.15M7.1 20.2l2.97-7.1M16.9 20.2l-2.97-7.1"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
    </svg>
  );
}
