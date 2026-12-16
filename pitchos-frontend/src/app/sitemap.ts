import type { MetadataRoute } from "next";

// URL cong khai cua site (de Google biet dia chi that). Doi duoc qua env.
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://datsan.zekima.com";
// Pitch Service tra ve danh sach san (mang thuan). Doi duoc qua env.
const PITCH_API = process.env.NEXT_PUBLIC_PITCH_API_URL ?? "http://localhost:8082/api/v1";

export const revalidate = 3600; // lam moi sitemap moi gio

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const base: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/dang-nhap`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/dang-ky`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const res = await fetch(`${PITCH_API}/pitches`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const pitches: Array<{ id: number }> = Array.isArray(data) ? data : [];
      for (const p of pitches) {
        base.push({
          url: `${SITE}/san/${p.id}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.8,
        });
      }
    }
  } catch {
    // Backend khong voi toi -> chi tra sitemap co ban (khong lam hong build).
  }

  return base;
}
