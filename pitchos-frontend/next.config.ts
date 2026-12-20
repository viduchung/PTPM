import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Xuat ban standalone de dong goi Docker gon nhe (chi copy .next/standalone).
  output: "standalone",
  images: {
    // Cho phep hien thi anh san tu bat ky domain nao (workshop). Trien khai that nen gioi han lai.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;
