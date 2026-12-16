import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/Logo";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Đặt sân",
    links: [
      { label: "Tìm sân bóng", href: "/" },
      { label: "Lịch sử đặt sân", href: "/lich-su" },
      { label: "Thông tin cá nhân", href: "/ho-so" },
    ],
  },
  {
    title: "Dành cho chủ sân",
    links: [
      { label: "Đăng ký làm đối tác", href: "/dang-ky" },
      { label: "Đăng nhập chủ sân", href: "/dang-nhap" },
      { label: "Quản lý lịch sân", href: "/dang-nhap" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Hướng dẫn đặt sân", href: "/" },
      { label: "Chính sách hủy sân", href: "/" },
      { label: "Câu hỏi thường gặp", href: "/" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="container-page py-12">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2.6fr]">
          {/* Cột thương hiệu */}
          <div className="space-y-4">
            <Logo href={null} />
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Nền tảng đặt sân bóng đá trực tuyến: tìm sân theo khu vực, xem khung giờ trống theo thời gian thực
              và giữ chỗ chỉ trong vài bước — cam kết không trùng lịch.
            </p>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-primary" /> 1900 6868
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" /> hotro@sanbongonline.vn
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> Hà Nội · Đà Nẵng · TP. Hồ Chí Minh
              </p>
            </div>
          </div>

          {/* Các cột liên kết */}
          <div className="grid gap-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="mb-3 text-sm font-bold text-foreground">{col.title}</h3>
                <ul className="space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-sm text-muted-foreground transition-colors hover:text-primary"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Sân Bóng Online. Hệ thống quản lý và đặt lịch sân bóng đá trực tuyến.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" /> Thanh toán mô phỏng an toàn
            </span>
            <Link href="/" className="text-xs text-muted-foreground transition-colors hover:text-primary">
              Điều khoản sử dụng
            </Link>
            <Link href="/" className="text-xs text-muted-foreground transition-colors hover:text-primary">
              Chính sách bảo mật
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
