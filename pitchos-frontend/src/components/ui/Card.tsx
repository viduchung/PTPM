import type { HTMLAttributes, ReactNode } from "react";

type Elevation = "flat" | "sm" | "md";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Mức đổ bóng: flat = chỉ viền, sm = mặc định, md = nổi rõ (modal, panel quan trọng). */
  elevation?: Elevation;
  /** Bật hiệu ứng nhấc nhẹ khi hover (dùng cho thẻ có thể bấm vào). */
  interactive?: boolean;
}

const ELEVATION_CLASSES: Record<Elevation, string> = {
  flat: "shadow-none",
  sm: "shadow-sm",
  md: "shadow-md",
};

export function Card({
  className = "",
  elevation = "sm",
  interactive = false,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface ${ELEVATION_CLASSES[elevation]} ${
        interactive ? "lift hover:border-primary/35" : ""
      } ${className}`}
      {...rest}
    />
  );
}

export function CardBody({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`p-5 ${className}`} {...rest} />;
}

/** Đầu thẻ có tiêu đề + mô tả + vùng hành động bên phải. */
export function CardHeader({
  title,
  description,
  action,
  className = "",
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4 ${className}`}
    >
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardFooter({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 border-t border-border px-5 py-3.5 ${className}`}
      {...rest}
    />
  );
}
