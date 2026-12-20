import type { BookingStatus, PitchStatus, UserRole } from "@/lib/types";

type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "primary" | "accent";

const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-success-soft text-success ring-success/20",
  warning: "bg-warning-soft text-warning ring-warning/20",
  danger: "bg-danger-soft text-danger ring-danger/20",
  info: "bg-info-soft text-info ring-info/20",
  neutral: "bg-surface-muted text-muted-foreground ring-border",
  primary: "bg-primary-soft text-primary ring-primary/20",
  accent: "bg-accent-soft text-accent ring-accent/20",
};

const DOT_CLASSES: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-muted-foreground",
  primary: "bg-primary",
  accent: "bg-accent",
};

export function Badge({
  tone = "neutral",
  dot = false,
  className = "",
  children,
}: {
  tone?: Tone;
  /** Hien cham tron mau trang thai phia truoc nhan. */
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[tone]}`} />}
      {children}
    </span>
  );
}

// ---- Trang thai don dat (Booking Service): cho_duyet | da_duyet | tu_choi ----
const BOOKING_STATUS_LABEL: Record<BookingStatus, { label: string; tone: Tone }> = {
  cho_duyet: { label: "Chờ duyệt", tone: "warning" },
  da_duyet: { label: "Đã duyệt", tone: "success" },
  tu_choi: { label: "Đã từ chối", tone: "danger" },
};

export function BookingStatusBadge({ status, className = "" }: { status: BookingStatus; className?: string }) {
  const cfg = BOOKING_STATUS_LABEL[status];
  return (
    <Badge tone={cfg.tone} dot className={className}>
      {cfg.label}
    </Badge>
  );
}

// ---- Trang thai san (Pitch Service): hoat_dong | bao_tri ----
const PITCH_STATUS_LABEL: Record<PitchStatus, { label: string; tone: Tone }> = {
  hoat_dong: { label: "Đang hoạt động", tone: "success" },
  bao_tri: { label: "Bảo trì", tone: "warning" },
};

export function PitchStatusBadge({ status, className = "" }: { status: PitchStatus; className?: string }) {
  const cfg = PITCH_STATUS_LABEL[status];
  return (
    <Badge tone={cfg.tone} dot className={className}>
      {cfg.label}
    </Badge>
  );
}

// ---- Vai tro (Auth Service): user | chusan | admin ----
const ROLE_LABEL: Record<UserRole, { label: string; tone: Tone }> = {
  user: { label: "Khách hàng", tone: "info" },
  chusan: { label: "Chủ sân", tone: "primary" },
  admin: { label: "Quản trị viên", tone: "accent" },
};

export function RoleBadge({ role, className = "" }: { role: UserRole; className?: string }) {
  const cfg = ROLE_LABEL[role];
  return (
    <Badge tone={cfg.tone} className={className}>
      {cfg.label}
    </Badge>
  );
}
