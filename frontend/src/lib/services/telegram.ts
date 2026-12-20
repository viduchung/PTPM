import { api } from "@/lib/apiClient";
import type {
  TelegramAdminConfigDto,
  TelegramOwnerStatusDto,
  TelegramTokenDto,
} from "@/lib/types";

// ---- ADMIN ----

export function getAdminTelegramConfig() {
  return api.booking.get<TelegramAdminConfigDto>("/telegram/admin/config");
}

export function saveAdminTelegramConfig(payload: { botToken?: string; enabled?: boolean }) {
  return api.booking.put<TelegramAdminConfigDto>("/telegram/admin/config", payload);
}

export function resetOwnerTelegramToken(ownerId: number) {
  return api.booking.post<TelegramTokenDto>(`/telegram/admin/owners/${ownerId}/reset-token`);
}

export function syncTelegramUpdates() {
  return api.booking.post<{ synced: boolean; newlyLinked: number }>("/telegram/admin/sync");
}

// ---- CHU SAN ----

export function getOwnerTelegramStatus() {
  return api.booking.get<TelegramOwnerStatusDto>("/telegram/owner/status");
}

export function createOwnerTelegramToken() {
  return api.booking.post<TelegramTokenDto>("/telegram/owner/connect-token");
}

export function verifyOwnerTelegramConnection() {
  return api.booking.post<TelegramOwnerStatusDto>("/telegram/owner/verify");
}

export function disconnectOwnerTelegram() {
  return api.booking.delete<void>("/telegram/owner/disconnect");
}
