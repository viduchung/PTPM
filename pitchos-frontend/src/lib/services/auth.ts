import { api } from "@/lib/apiClient";
import type { UserDto } from "@/lib/types";

/** GET /users/me - thong tin tai khoan dang dang nhap. */
export function getMe() {
  return api.auth.get<UserDto>("/users/me");
}

/** GET /users/{id} - user chi xem duoc chinh minh; chusan/admin xem moi tai khoan. */
export function getUserById(id: number) {
  return api.auth.get<UserDto>(`/users/${id}`);
}

/** GET /users - chi admin. Tra ve mang (khong phan trang). */
export function getAllUsers() {
  return api.auth.get<UserDto[]>("/users");
}
