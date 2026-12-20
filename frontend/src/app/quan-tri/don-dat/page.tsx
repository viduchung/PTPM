"use client";

import { ApproveBookingTool } from "@/components/booking/ApproveBookingTool";

export default function AdminBookingsPage() {
  return (
    <ApproveBookingTool
      scope="admin"
      title="Quản lý & duyệt toàn bộ đơn đặt"
      description="Theo dõi, duyệt hoặc từ chối tất cả đơn đặt sân trên toàn hệ thống."
    />
  );
}
