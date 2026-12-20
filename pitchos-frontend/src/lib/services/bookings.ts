import { api } from "@/lib/apiClient";
import type { BookingDto, BookingStatus, CreateBookingPayload } from "@/lib/types";

/**
 * POST /bookings - chi role user. userId lay tu JWT.
 * Idempotency-Key tuy chon: gui lap cung khoa + cung noi dung -> tra lai don cu (200), khong tao moi.
 */
export function createBooking(payload: CreateBookingPayload, idempotencyKey?: string) {
  return api.booking.post<BookingDto>("/bookings", payload, {
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  });
}

/** GET /bookings/my-bookings - don dat cua chinh nguoi dang dang nhap. Tra ve mang. */
export function getMyBookings() {
  return api.booking.get<BookingDto[]>("/bookings/my-bookings");
}

/** PATCH /bookings/{id}/status - chusan | admin: duyet (da_duyet) / tu choi (tu_choi). */
export function updateBookingStatus(id: number, status: BookingStatus) {
  return api.booking.patch<BookingDto>(`/bookings/${id}/status`, { status });
}
