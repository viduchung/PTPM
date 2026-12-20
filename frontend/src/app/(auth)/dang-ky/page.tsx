"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AtSign, Eye, EyeOff, Lock, Mail, Phone, User, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/apiClient";

const PHONE_REGEX = /^0[0-9]{9}$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const { success, error } = useToast();
  const router = useRouter();

  const [form, setForm] = useState({
    username: "",
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (form.username.trim().length < 4) errors.username = "Tên đăng nhập phải từ 4 ký tự";
    if (!form.fullName.trim()) errors.fullName = "Vui lòng nhập họ tên";
    if (!form.email.trim()) errors.email = "Vui lòng nhập email";
    if (form.phone.trim() && !PHONE_REGEX.test(form.phone.trim()))
      errors.phone = "Số điện thoại không hợp lệ (vd 0912345678)";
    if (form.password.length < 6) errors.password = "Mật khẩu phải có ít nhất 6 ký tự";
    if (form.password !== form.confirmPassword) errors.confirmPassword = "Mật khẩu xác nhận không khớp";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      // Tai khoan dang ky qua FE luon la vai tro 'user' (BE quyet dinh, khong cho client chon).
      await register({
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      success("Đăng ký thành công!");
      router.push("/");
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details) setFieldErrors(err.details);
        error(err.message);
      } else {
        error("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[500px] animate-[fade-up_0.4s_ease-out] rounded-2xl border border-border-strong/80 bg-surface p-6 shadow-md sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Tạo tài khoản</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Đăng ký tài khoản khách hàng để bắt đầu đặt sân.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Tên đăng nhập"
          name="username"
          required
          leadingIcon={<AtSign />}
          value={form.username}
          onChange={(e) => setField("username", e.target.value)}
          error={fieldErrors.username}
          hint="Dùng để đăng nhập, từ 4 ký tự"
          placeholder="vd: khachhang01"
          autoComplete="username"
          className="border-border-strong/90"
        />
        <Input
          label="Họ và tên"
          name="fullName"
          required
          leadingIcon={<User />}
          value={form.fullName}
          onChange={(e) => setField("fullName", e.target.value)}
          error={fieldErrors.fullName}
          placeholder="Nguyễn Văn A"
          autoComplete="name"
          className="border-border-strong/90"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            name="email"
            type="email"
            required
            leadingIcon={<Mail />}
            value={form.email}
            onChange={(e) => setField("email", e.target.value)}
            error={fieldErrors.email}
            placeholder="ban@vidu.vn"
            autoComplete="email"
            className="border-border-strong/90"
          />
          <Input
            label="Số điện thoại"
            name="phone"
            leadingIcon={<Phone />}
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            error={fieldErrors.phone}
            placeholder="0912345678"
            autoComplete="tel"
            className="border-border-strong/90"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Mật khẩu"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            leadingIcon={<Lock />}
            value={form.password}
            onChange={(e) => setField("password", e.target.value)}
            error={fieldErrors.password}
            hint="Ít nhất 6 ký tự"
            placeholder="••••••••"
            autoComplete="new-password"
            className="border-border-strong/90"
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <Input
            label="Xác nhận mật khẩu"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            required
            leadingIcon={<Lock />}
            value={form.confirmPassword}
            onChange={(e) => setField("confirmPassword", e.target.value)}
            error={fieldErrors.confirmPassword}
            placeholder="••••••••"
            autoComplete="new-password"
            className="border-border-strong/90"
          />
        </div>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Tạo tài khoản
        </Button>
      </form>

      <p className="mt-5 flex items-center justify-center gap-1.5 border-t border-border pt-5 text-center text-sm text-muted-foreground">
        <UserRound className="h-4 w-4" />
        Đã có tài khoản?{" "}
        <Link href="/dang-nhap" className="font-semibold text-primary underline-offset-4 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
