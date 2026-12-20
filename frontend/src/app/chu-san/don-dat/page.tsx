"use client";

import { ApproveBookingTool } from "@/components/booking/ApproveBookingTool";

export default function OwnerBookingsPage() {
  return (
    <ApproveBookingTool
      scope="owner"
      title="Duyệt đơn đặt sân của bạn"
      description="Danh sách các đơn đặt tại sân bạn đang sở hữu. Bấm Duyệt đơn hoặc Từ chối trực tiếp ngay bên dưới."
    />
  );
}
