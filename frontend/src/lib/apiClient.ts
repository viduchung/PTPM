import type { ApiErrorBody } from "./types";

/**
 * PitchOS co 3 microservice rieng, moi cai mot cong (khong co API Gateway):
 *   auth -> 8081, pitch -> 8082, booking -> 8083.
 * Client nay chon base URL theo ten service khi goi.
 */
export type ServiceName = "auth" | "pitch" | "booking";

const BASE_URLS: Record<ServiceName, string> = {
  auth: process.env.NEXT_PUBLIC_AUTH_API_URL ?? "http://localhost:8081/api/v1",
  pitch: process.env.NEXT_PUBLIC_PITCH_API_URL ?? "http://localhost:8082/api/v1",
  booking: process.env.NEXT_PUBLIC_BOOKING_API_URL ?? "http://localhost:8083/api/v1",
};

// Token dung chung cho ca 3 service (cung ky bang JWT_SECRET chung).
const ACCESS_TOKEN_KEY = "pitchos_access_token";

/** Loi tra ve tu API, boc lai ApiError chuan cua BE de UI hien thi ro rang. */
export class ApiClientError extends Error {
  status: number;
  /** Chi tiet loi validation theo tung truong (neu co). */
  details?: Record<string, string> | null;
  /** So giay can cho khi bi gioi han tan suat 429 (header Retry-After). */
  retryAfterSeconds?: number;

  constructor(body: ApiErrorBody, retryAfterSeconds?: number) {
    super(body.message || "Da co loi xay ra");
    this.status = body.status;
    this.details = body.errors ?? null;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
}

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Mac dinh true: tu dong gan Bearer token neu co. */
  auth?: boolean;
  query?: Record<string, QueryValue>;
  /** Header bo sung, vi du Idempotency-Key cho dat san. */
  headers?: Record<string, string>;
}

function buildUrl(service: ServiceName, path: string, query?: RequestOptions["query"]): string {
  const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
  const url = new URL(`${BASE_URLS[service]}${path}`, base);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

async function request<T>(service: ServiceName, path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, query, headers: extraHeaders } = options;

  const headers: Record<string, string> = { ...extraHeaders };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const res = await fetch(buildUrl(service, path, query), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  // Khong co refresh token trong he thong -> 401 nghia la het phien, dang xuat ngay.
  if (res.status === 401 && auth) {
    clearAccessToken();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pitchos:unauthorized"));
    }
  }

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const parsed = json && typeof json === "object" ? (json as ApiErrorBody) : null;
    const retryHeader = res.headers.get("Retry-After");
    const retrySec = retryHeader && /^\d+$/.test(retryHeader.trim()) ? Number(retryHeader.trim()) : undefined;
    throw new ApiClientError(
      parsed ?? {
        status: res.status,
        error: res.statusText,
        message: "Đã có lỗi xảy ra, vui lòng thử lại",
      },
      retrySec
    );
  }

  return json as T;
}

/** Tao bo ham goi cho mot service cu the. */
function clientFor(service: ServiceName) {
  return {
    get: <T>(path: string, query?: RequestOptions["query"]) => request<T>(service, path, { method: "GET", query }),
    post: <T>(path: string, body?: unknown, options?: Partial<RequestOptions>) =>
      request<T>(service, path, { method: "POST", body, ...options }),
    put: <T>(path: string, body?: unknown, options?: Partial<RequestOptions>) =>
      request<T>(service, path, { method: "PUT", body, ...options }),
    patch: <T>(path: string, body?: unknown, options?: Partial<RequestOptions>) =>
      request<T>(service, path, { method: "PATCH", body, ...options }),
    delete: <T>(path: string, options?: Partial<RequestOptions>) =>
      request<T>(service, path, { method: "DELETE", ...options }),
  };
}

export const api = {
  auth: clientFor("auth"),
  pitch: clientFor("pitch"),
  booking: clientFor("booking"),
};
