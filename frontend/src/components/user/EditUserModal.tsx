"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { updateUser } from "@/lib/services/auth";
import { ApiClientError } from "@/lib/apiClient";
import { useToast } from "@/context/ToastContext";
import type { UserDto, UserRole } from "@/lib/types";

interface Props {
  user: UserDto | null;
  isSelf: boolean;
  onClose: () => void;
  onUpdated: (updated: UserDto) => void;
}

export function EditUserModal({ user, isSelf, onClose, onUpdated }: Props) {
  if (!user) return null;
  return <EditUserModalForm key={user.id} user={user} isSelf={isSelf} onClose={onClose} onUpdated={onUpdated} />;
}

function EditUserModalForm({
  user,
  isSelf,
  onClose,
  onUpdated,
}: {
  user: UserDto;
  isSelf: boolean;
  onClose: () => void;
  onUpdated: (updated: UserDto) => void;
}) {
  const { success, error } = useToast();
  const [form, setForm] = useState({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? "",
    role: user.role as UserRole,
    active: user.active !== false ? "true" : "false",
    newPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.fullName.trim()) e.fullName = "Vui lòng nhập họ và tên";
    if (!form.email.trim()) e.email = "Vui lòng nhập email";
    if (form.newPassword.trim() && form.newPassword.length < 6) {
      e.newPassword = "Mật khẩu mới phải có ít nhất 6 ký tự";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const updated = await updateUser(user.id, {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role,
        active: form.active === "true",
        newPassword: form.newPassword.trim() || undefined,
      });
      success(`Đã cập nhật tài khoản @${updated.username}.`);
      onUpdated(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details) setErrors(err.details);
        error(err.message);
      } else {
        error("Không thể cập nhật tài khoản.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Chỉnh sửa tài khoản @${user.username}`}
      description="Cập nhật thông tin cá nhân, vai trò, trạng thái khóa hoặc đặt lại mật khẩu."
      widthClassName="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Hủy bỏ
          </Button>
          <Button onClick={handleSubmit} loading={submitting}>
            Lưu thay đổi
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Họ và tên"
          required
          value={form.fullName}
          onChange={(e) => setField("fullName", e.target.value)}
          error={errors.fullName}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setField("email", e.target.value)}
            error={errors.email}
          />
          <Input
            label="Số điện thoại"
            type="tel"
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            error={errors.phone}
            placeholder="VD: 0912345678"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Vai trò"
            value={form.role}
            disabled={isSelf}
            onChange={(e) => setField("role", e.target.value)}
            hint={isSelf ? "Không thể tự đổi vai trò của mình" : undefined}
          >
            <option value="user">Khách hàng</option>
            <option value="chusan">Chủ sân</option>
            <option value="admin">Quản trị viên</option>
          </Select>
          <Select
            label="Trạng thái tài khoản"
            value={form.active}
            disabled={isSelf}
            onChange={(e) => setField("active", e.target.value)}
            hint={isSelf ? "Không thể tự khóa tài khoản mình" : undefined}
          >
            <option value="true">Đang hoạt động</option>
            <option value="false">Đã khóa (Ban)</option>
          </Select>
        </div>
        <Input
          label="Đặt lại mật khẩu mới (không bắt buộc)"
          type="password"
          value={form.newPassword}
          onChange={(e) => setField("newPassword", e.target.value)}
          error={errors.newPassword}
          hint="Bỏ trống nếu giữ nguyên mật khẩu hiện tại (tối thiểu 6 ký tự nếu đổi)"
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </div>
    </Dialog>
  );
}
