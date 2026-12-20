/** Lấy chữ cái đầu của tên để làm ảnh đại diện thay thế: "Nguyễn Văn A" -> "NA". */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Màu nền ổn định theo tên (cùng một người luôn ra cùng màu). */
const PALETTE = [
  "bg-primary-soft text-primary",
  "bg-info-soft text-info",
  "bg-accent-soft text-accent",
  "bg-warning-soft text-warning",
  "bg-danger-soft text-danger",
];

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
} as const;

export function Avatar({
  name,
  size = "md",
  className = "",
}: {
  name: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const hash = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const tone = PALETTE[hash % PALETTE.length];

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-1 ring-inset ring-black/5 ${tone} ${SIZE_CLASSES[size]} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
