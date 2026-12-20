// Định dạng ngày/giờ chuẩn Việt Nam (vi-VN, Asia/Ho_Chi_Minh) - xem tài liệu yêu cầu mục 1.2.

const VN_LOCALE = "vi-VN";
const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

/** "2026-10-05" -> "05/10/2026" */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

/** "18:00:00" hoac "18:00" -> "18:00" */
export function formatTime(isoTime: string | null | undefined): string {
  if (!isoTime) return "";
  return isoTime.slice(0, 5);
}

export function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return "";
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return isoDateTime;
  return new Intl.DateTimeFormat(VN_LOCALE, {
    timeZone: VN_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function todayIso(): string {
  const now = new Date();
  const vnDateStr = now.toLocaleDateString("en-CA", { timeZone: VN_TIMEZONE }); // yyyy-mm-dd
  return vnDateStr;
}

export function weekdayLabel(isoDate: string): string {
  const date = new Date(isoDate + "T00:00:00");
  const labels = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  return labels[date.getDay()] ?? "";
}
