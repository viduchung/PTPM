import { api } from "@/lib/apiClient";
import type { CreatePitchPayload, PitchDto, PitchStatus, PitchType, UpdatePitchPayload } from "@/lib/types";

export interface PitchFilter {
  pitchType?: PitchType;
  status?: PitchStatus;
}

/** GET /pitches - cong khai, tra ve mang (khong phan trang). */
export function listPitches(filter: PitchFilter = {}) {
  return api.pitch.get<PitchDto[]>("/pitches", { ...filter });
}

/** GET /pitches/my-pitches - chusan | admin: chi lay cac san do tai khoan dang dang nhap dang tai. */
export function getMyPitches() {
  return api.pitch.get<PitchDto[]>("/pitches/my-pitches");
}

/** GET /pitches/{id} - cong khai. */
export function getPitch(id: number) {
  return api.pitch.get<PitchDto>(`/pitches/${id}`);
}

/** POST /pitches - chusan | admin. */
export function createPitch(payload: CreatePitchPayload) {
  return api.pitch.post<PitchDto>("/pitches", payload);
}

/** PUT /pitches/{id} - chusan (san cua minh) | admin (tat ca). */
export function updatePitch(id: number, payload: UpdatePitchPayload) {
  return api.pitch.put<PitchDto>(`/pitches/${id}`, payload);
}

/** PATCH /pitches/{id}/status - chusan (san cua minh) | admin (tat ca). */
export function updatePitchStatus(id: number, status: PitchStatus) {
  return api.pitch.patch<PitchDto>(`/pitches/${id}/status`, { status });
}

/** DELETE /pitches/{id} - chusan (san cua minh) | admin (tat ca). */
export function deletePitch(id: number) {
  return api.pitch.delete<void>(`/pitches/${id}`);
}
