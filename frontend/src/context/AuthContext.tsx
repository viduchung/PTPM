"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, clearAccessToken, getAccessToken, setAccessToken } from "@/lib/apiClient";
import type { LoginResponse, RegisterPayload, UserDto } from "@/lib/types";

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  /** Dang nhap bang TEN DANG NHAP (khong phai email). */
  login: (username: string, password: string) => Promise<UserDto>;
  register: (payload: RegisterPayload) => Promise<UserDto>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const loadMe = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.auth.get<UserDto>("/users/me");
      setUser(me);
    } catch {
      clearAccessToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
    // Khi bat ki service nao tra 401 -> apiClient phat su kien nay -> dang xuat.
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("pitchos:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("pitchos:unauthorized", handleUnauthorized);
  }, [loadMe]);

  const login = useCallback(async (username: string, password: string) => {
    const resp = await api.auth.post<LoginResponse>("/auth/login", { username, password }, { auth: false });
    setAccessToken(resp.accessToken);
    // login chi tra ve thong tin rut gon -> goi /users/me de lay UserDto day du.
    const me = await api.auth.get<UserDto>("/users/me");
    setUser(me);
    return me;
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      // BE tra ve UserResponse (khong kem token) -> dang ky xong tu dong dang nhap.
      await api.auth.post<UserDto>("/auth/register", payload, { auth: false });
      return login(payload.username, payload.password);
    },
    [login]
  );

  const logout = useCallback(() => {
    clearAccessToken();
    setUser(null);
    router.push("/dang-nhap");
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshMe: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phai duoc dung ben trong AuthProvider");
  }
  return ctx;
}
