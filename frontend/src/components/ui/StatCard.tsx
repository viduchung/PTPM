import type { LucideIcon } from "lucide-react";
import { Card } from "./Card";

type Tone = "primary" | "info" | "warning" | "success" | "danger" | "accent";

const TONE_CLASSES: Record<Tone, { chip: string; bar: string }> = {
  primary: { chip: "bg-primary-soft text-primary", bar: "bg-primary" },
  info: { chip: "bg-info-soft text-info", bar: "bg-info" },
  warning: { chip: "bg-warning-soft text-warning", bar: "bg-warning" },
  success: { chip: "bg-success-soft text-success", bar: "bg-success" },
  danger: { chip: "bg-danger-soft text-danger", bar: "bg-danger" },
  accent: { chip: "bg-accent-soft text-accent", bar: "bg-accent" },
};

/** Thẻ KPI dùng chung cho dashboard (chủ sân / admin). */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  hint,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
  /** Dòng chú thích nhỏ dưới con số (ví dụ "so với hôm qua"). */
  hint?: string;
}) {
  const t = TONE_CLASSES[tone];

  return (
    <Card className="relative overflow-hidden" interactive>
      {/* Vạch màu mảnh bên trái để phân loại nhóm chỉ số bằng mắt */}
      <span className={`absolute inset-y-0 left-0 w-1 ${t.bar} opacity-80`} />
      <div className="flex items-start gap-4 p-5 pl-6">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.chip}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 truncate text-2xl font-bold tracking-tight text-foreground">{value}</p>
          {hint && <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
    </Card>
  );
}
