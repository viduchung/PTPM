"use client";

import { PitchManager } from "@/components/pitch/PitchManager";

export default function AdminPitchesPage() {
  return (
    <PitchManager
      scope="admin"
      title="Quản lý tất cả sân"
      description="Quản trị viên có toàn quyền thêm mới, chỉnh sửa, đổi trạng thái và xóa mọi sân trên hệ thống."
    />
  );
}
