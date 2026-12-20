// Cac kieu du lieu phan chieu DTO that cua 3 microservice PitchOS (Spring Boot):
//   - Auth Service   (com.pitchos.auth)    cong 8081
//   - Pitch Service  (com.pitchos.pitch)   cong 8082
//   - Booking Service(com.pitchos.booking) cong 8083
// Quy uoc enum viet THUONG, dung y het BE (role: user|chusan|admin, ...).

// ---- Auth Service ----
export type UserRole = "user" | "chusan" | "admin";

/** Phan hoi dang nhap: GET khong tra ve, chi POST /auth/login. */
export interface LoginResponse {
  accessToken: string;
  tokenType: string; // luon "Bearer"
  expiresIn: number; // giay
  userId: number;
  username: string;
  fullName: string;
  role: UserRole;
}

/** Thong tin tai khoan (GET /users/me, /users/{id}, /users). Khong bao gio chua password. */
export interface UserDto {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  active?: boolean;
  createdAt: string;
}

export interface UpdateUserPayload {
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  active?: boolean;
  newPassword?: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

// ---- Pitch Service ----
export type PitchType = "san_5" | "san_7" | "san_10";
export type PitchStatus = "hoat_dong" | "bao_tri";

export interface PitchDto {
  id: number;
  name: string;
  pitchType: PitchType;
  pricePerHour: number;
  address: string;
  thumbnailUrl: string | null;
  googleMapUrl: string | null;
  status: PitchStatus;
  ownerId: number | null;
  ownerPhone: string | null;
  createdAt: string;
}

export interface CreatePitchPayload {
  name: string;
  pitchType: PitchType;
  pricePerHour: number;
  address: string;
  thumbnailUrl?: string;
  googleMapUrl?: string;
  ownerPhone?: string;
}

export interface UpdatePitchPayload extends CreatePitchPayload {
  status?: PitchStatus;
}

// ---- Booking Service ----
export type BookingStatus = "cho_duyet" | "da_duyet" | "tu_choi";

export interface BookingDto {
  id: number;
  userId: number;
  pitchId: number;
  startTime: string; // LocalDateTime ISO: "yyyy-MM-ddTHH:mm:ss"
  endTime: string;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
}

export interface CreateBookingPayload {
  pitchId: number;
  startTime: string; // "yyyy-MM-ddTHH:mm:ss"
  endTime: string;
}

// ---- Telegram Notification (Booking Service) ----
export interface TelegramOwnerBindingSummary {
  ownerId: number;
  connected: boolean;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  connectedAt: string | null;
  latestToken: string | null;
  latestTokenUsed: boolean | null;
  latestTokenExpiresAt: string | null;
  deepLink: string | null;
  cooldownRemainingSeconds: number;
}

export interface TelegramAdminConfigDto {
  configured: boolean;
  maskedToken: string | null;
  botUsername: string | null;
  botName: string | null;
  enabled: boolean;
  cooldownSeconds: number;
  updatedAt: string | null;
  owners: TelegramOwnerBindingSummary[];
}

export interface TelegramOwnerStatusDto {
  botConfigured: boolean;
  botUsername: string | null;
  botName: string | null;
  botEnabled: boolean;
  connected: boolean;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  connectedAt: string | null;
  activeToken: string | null;
  deepLink: string | null;
  tokenExpiresAt: string | null;
  cooldownSeconds: number;
  cooldownRemainingSeconds: number;
}

export interface TelegramTokenDto {
  ownerId: number;
  token: string;
  deepLink: string;
  expiresAt: string;
  cooldownSeconds: number;
}

// ---- Khuon loi dung chung cho ca 3 service ----
export interface ApiErrorBody {
  timestamp?: string;
  status: number;
  error?: string;
  message: string;
  path?: string;
  /** Map {tenTruong: thongBao} khi loi validation 400. */
  errors?: Record<string, string>;
}
