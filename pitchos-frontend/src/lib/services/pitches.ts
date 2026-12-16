import { api } from "@/lib/apiClient";
import type { CreatePitchPayload, PitchDto, PitchStatus, PitchType } from "@/lib/types";

export interface PitchFilter {
  pitchType?: PitchType;
  status?: PitchStatus;
}

/** GET /pitches - cong khai, tra ve mang (khong phan trang). */
export function listPitches(filter: PitchFilter = {}) {
  return api.pitch.get<PitchDto[]>("/pitches", { ...filter });
}

/** GET /pitches/{id} - cong khai. */
export function getPitch(id: number) {
  return api.pitch.get<PitchDto>(`/pitches/${id}`);
}

/** POST /pitches - chusan | admin. */
export function createPitch(payload: CreatePitchPayload) {
  return api.pitch.post<PitchDto>("/pitches", payload);
}

/** PATCH /pitches/{id}/status - chusan | admin. */
export function updatePitchStatus(id: number, status: PitchStatus) {
  return api.pitch.patch<PitchDto>(`/pitches/${id}/status`, { status });
}
