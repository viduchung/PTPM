import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-geist-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  // Dia chi goc de bien link OG/canonical thanh URL tuyet doi. Doi duoc qua env.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://datsan.zekima.com"),
  title: {
    default: "Sân Bóng Online - Đặt lịch sân bóng đá trực tuyến",
    template: "%s · Sân Bóng Online",
  },
  description:
    "Tìm và đặt sân bóng đá gần bạn chỉ trong 30 giây: xem khung giờ trống theo thời gian thực, giữ chỗ ngay và thanh toán bằng mã QR.",
  keywords: ["đặt sân bóng", "sân cỏ nhân tạo", "sân bóng đá", "đặt lịch sân", "sân bóng gần đây"],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Sân Bóng Online",
    title: "Sân Bóng Online - Đặt lịch sân bóng đá trực tuyến",
    description: "Hàng trăm sân cỏ nhân tạo trên toàn quốc, đặt lịch nhanh chóng, chống trùng lịch tuyệt đối.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f8a4a" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1310" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
