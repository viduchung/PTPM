/** 150000 -> "150.000 ₫" (định dạng tiền VND theo tài liệu yêu cầu mục 1.2). */
export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "0 ₫";
  const rounded = Math.round(amount);
  const formatted = rounded.toLocaleString("vi-VN");
  return `${formatted} ₫`;
}
