import type { ReactNode } from "react";

/**
 * Bảng dữ liệu dùng chung cho các màn quản trị.
 * Trên màn hình nhỏ, các trang sẽ dùng danh sách thẻ thay cho bảng (xem từng trang).
 */
export function Table({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-border bg-surface shadow-sm ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    </div>
  );
}

export function Thead({ columns }: { columns: (string | { label: string; align?: "left" | "right" | "center" })[] }) {
  return (
    <thead>
      <tr className="border-b border-border bg-surface-muted/70">
        {columns.map((col, i) => {
          const label = typeof col === "string" ? col : col.label;
          const align = typeof col === "string" ? "left" : col.align ?? "left";
          return (
            <th
              key={i}
              scope="col"
              className={`whitespace-nowrap px-3.5 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground xl:px-4 ${
                align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
              }`}
            >
              {label}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

export function Tbody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function Tr({ children }: { children: ReactNode }) {
  return <tr className="transition-colors hover:bg-surface-muted/50">{children}</tr>;
}

export function Td({
  children,
  align = "left",
  className = "",
}: {
  children: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  return (
    <td
      className={`px-3.5 py-3.5 align-middle xl:px-4 ${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      } ${className}`}
    >
      {children}
    </td>
  );
}
