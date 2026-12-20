import type { Metadata } from "next";
import { FieldDetailView } from "./FieldDetailView";

export const metadata: Metadata = {
  title: "Chi tiết sân bóng",
  description: "Xem thông tin sân, đơn giá theo giờ và gửi yêu cầu đặt sân trực tuyến.",
};

export default async function FieldDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FieldDetailView fieldId={Number(id)} />;
}
