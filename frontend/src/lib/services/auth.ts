import { api } from "@/lib/apiClient";
import type { UpdateUserPayload, UserDto } from "@/lib/types";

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

/** PUT /users/{id} - chi admin: sua ho ten, email, SDT, vai tro, trang thai, doi mat khau. */
export function updateUser(id: number, payload: UpdateUserPayload) {
  return api.auth.put<UserDto>(`/users/${id}`, payload);
}

/** PATCH /users/{id}/status - chi admin: khoa (ban) hoac mo khoa tai khoan. */
export function updateUserStatus(id: number, active: boolean) {
  return api.auth.patch<UserDto>(`/users/${id}/status`, { active });
}

/** DELETE /users/{id} - chi admin: xoa tai khoan. */
export function deleteUser(id: number) {
  return api.auth.delete<void>(`/users/${id}`);
}
