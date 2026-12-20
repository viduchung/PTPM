"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck, Store, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/apiClient";
import type { UserRole } from "@/lib/types";

// Tai khoan mau cua he thong (seed): mat khau dung chung 123456.
const DEMO_ACCOUNTS = [
  { label: "Quản trị viên", username: "admin", password: "123456", icon: ShieldCheck },
  { label: "Chủ sân", username: "chusan", password: "123456", icon: Store },
  { label: "Khách hàng", username: "user", password: "123456", icon: User },
];

function homeFor(role: UserRole): string {
  if (role === "admin") return "/quan-tri/san";
  if (role === "chusan") return "/chu-san/san";
  return "/";
}

export default function LoginPage() {
  const { login } = useAuth();
  const { success, error } = useToast();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const doLogin = async (loginUsername: string, loginPassword: string) => {
    setFieldErrors({});
    setSubmitting(true);
    try {
      const user = await login(loginUsername, loginPassword);
      success("Đăng nhập thành công!");
      router.push(homeFor(user.role));
    } catch (err) {
      if (err instanceof ApiClientError) {
        error(err.message);
      } else {
        error("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!username.trim()) errors.username = "Vui lòng nhập tên đăng nhập";
    if (!password) errors.password = "Vui lòng nhập mật khẩu";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    doLogin(username.trim(), password);
  };

  return (
    <div className="w-full max-w-[440px] animate-[fade-up_0.4s_ease-out] rounded-2xl border border-border-strong/80 bg-surface p-6 shadow-md sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Đăng nhập</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Chào mừng bạn quay trở lại. Đăng nhập để tiếp tục đặt sân.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Tên đăng nhập"
          name="username"
          required
          leadingIcon={<User />}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={fieldErrors.username}
          placeholder="VD: user"
          autoComplete="username"
          className="border-border-strong/90"
        />
        <Input
          label="Mật khẩu"
          name="password"
          type={showPassword ? "text" : "password"}
          required
          leadingIcon={<Lock />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          placeholder="••••••••"
          autoComplete="current-password"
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
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Đăng nhập
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/dang-ky" className="font-semibold text-primary underline-offset-4 hover:underline">
          Đăng ký ngay
        </Link>
      </p>

      <div className="mt-7 border-t border-border pt-6">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Tài khoản dùng thử
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={submitting}
              onClick={() => doLogin(acc.username, acc.password)}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-border-strong/80 bg-surface-muted/40 px-2 py-3 text-xs font-semibold text-foreground shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-surface hover:text-primary hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <acc.icon className="h-4 w-4 text-primary" />
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
