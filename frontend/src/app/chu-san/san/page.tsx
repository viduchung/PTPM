"use client";

import { PitchManager } from "@/components/pitch/PitchManager";

export default function OwnerPitchesPage() {
  return (
    <PitchManager
      scope="owner"
      title="Sân của tôi"
      description="Chỉ hiển thị các sân do bạn đăng tải. Bạn có thể thêm mới, chỉnh sửa, bật/tắt bảo trì hoặc xóa sân của mình."
    />
  );
}
