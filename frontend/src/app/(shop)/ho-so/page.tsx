"use client";

import { AtSign, Mail, Phone, User } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { Avatar } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";

function InfoRow({ icon: Icon, label, value }: { icon: typeof User; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold text-foreground">{value || "—"}</p>
      </div>
    </div>
  );
}

function ProfileContent() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <PageHeader
        title="Thông tin cá nhân"
        description="Thông tin tài khoản của bạn trong hệ thống PitchOS."
        breadcrumbs={[{ label: "Trang chủ", href: "/" }, { label: "Thông tin cá nhân" }]}
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 p-5">
          <Avatar name={user.fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-foreground">{user.fullName}</p>
            <p className="truncate text-sm text-muted-foreground">@{user.username}</p>
          </div>
          <RoleBadge role={user.role} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Chi tiết tài khoản" description="Các thông tin định danh của bạn." />
        <CardBody className="!p-0">
          <div className="divide-y divide-border">
            <InfoRow icon={AtSign} label="Tên đăng nhập" value={user.username} />
            <InfoRow icon={User} label="Họ và tên" value={user.fullName} />
            <InfoRow icon={Mail} label="Email" value={user.email} />
            <InfoRow icon={Phone} label="Số điện thoại" value={user.phone} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RoleGuard role="user">
      <ProfileContent />
    </RoleGuard>
  );
}
