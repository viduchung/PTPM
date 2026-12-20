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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "PitchOS - Hệ thống Đặt sân bóng trực tuyến",
    template: "%s · PitchOS",
  },
  description:
    "Tìm và đặt sân bóng đá trực tuyến cùng PitchOS: xem đơn giá minh bạch, chọn khung giờ trống, chống trùng lịch tuyệt đối và duyệt đơn nhanh chóng.",
  keywords: ["PitchOS", "đặt sân bóng", "sân cỏ nhân tạo", "sân bóng đá", "đặt lịch sân"],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "PitchOS",
    title: "PitchOS - Hệ thống Đặt sân bóng trực tuyến",
    description: "Hàng trăm sân cỏ nhân tạo, đặt lịch nhanh chóng, chống trùng lịch tuyệt đối.",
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
    <html lang="vi" data-scroll-behavior="smooth" className={`${beVietnamPro.variable} min-h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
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
