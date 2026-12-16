"use client";

import { CheckCircle2, XCircle, X, Info } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const value: ToastContextValue = {
    success: (message) => push("success", message),
    error: (message) => push("error", message),
    info: (message) => push("info", message),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2.5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`animate-in pointer-events-auto flex items-start gap-3 rounded-xl border bg-surface px-4 py-3.5 text-sm shadow-lg ring-1 ring-inset ${
              toast.kind === "success"
                ? "border-success/25 ring-success/10"
                : toast.kind === "error"
                ? "border-danger/25 ring-danger/10"
                : "border-border ring-transparent"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                toast.kind === "success"
                  ? "bg-success-soft text-success"
                  : toast.kind === "error"
                  ? "bg-danger-soft text-danger"
                  : "bg-info-soft text-info"
              }`}
            >
              {toast.kind === "success" && <CheckCircle2 className="h-4 w-4" />}
              {toast.kind === "error" && <XCircle className="h-4 w-4" />}
              {toast.kind === "info" && <Info className="h-4 w-4" />}
            </span>
            <span className="flex-1 pt-1 leading-relaxed text-foreground">{toast.message}</span>
            <button
              type="button"
              aria-label="Đóng thông báo"
              className="cursor-pointer pt-1 text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast phải được dùng bên trong ToastProvider");
  }
  return ctx;
}
