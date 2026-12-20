import { CalendarCheck2, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

const HIGHLIGHTS = [
  {
    icon: CalendarCheck2,
    title: "Lịch trống theo thời gian thực",
    desc: "Xem chính xác khung giờ còn trống của từng sân, không cần gọi điện hỏi chủ sân.",
  },
  {
    icon: ShieldCheck,
    title: "Chống trùng lịch tuyệt đối",
    desc: "Khung giờ được khóa ngay khi bạn giữ chỗ, không lo hai đội trùng giờ.",
  },
  {
    icon: Sparkles,
    title: "Quản lý sân trong một trang",
    desc: "Chủ sân duyệt đơn, khóa giờ bảo trì và theo dõi doanh thu ở cùng một nơi.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Cột thương hiệu - chỉ hiện trên màn hình lớn */}
      <aside className="brand-gradient relative hidden w-[44%] shrink-0 overflow-hidden lg:flex lg:flex-col lg:justify-between">
        <div className="pitch-pattern absolute inset-0" aria-hidden />
        <div
          className="absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-white/10 blur-3xl"
          aria-hidden
        />
        <div className="relative p-10">
          <Logo onDark />
        </div>
        <div className="relative px-10">
          <h2 className="max-w-sm text-3xl font-extrabold leading-tight tracking-tight text-white">
            Sân bóng của bạn, đặt trước chỉ trong vài phút.
          </h2>
          <ul className="mt-9 space-y-6">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-inset ring-white/20">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 max-w-xs text-sm leading-relaxed text-white/75">{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative p-10 text-xs text-white/60">
          © {new Date().getFullYear()} PitchOS · Hệ thống đặt lịch sân bóng đá trực tuyến
        </p>
      </aside>

      {/* Cột biểu mẫu */}
      <div className="flex flex-1 flex-col bg-background">
        <header className="flex h-16 items-center justify-between border-b border-border/70 bg-surface/80 px-4 backdrop-blur-md sm:px-8 lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
          <div className="lg:invisible">
            <Logo size="sm" />
          </div>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
