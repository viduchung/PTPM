package com.pitchos.booking.dto;

/**
 * Kết quả của lệnh tạo đơn (TH9-10, Kịch bản 5).
 *
 * @param booking  đơn đặt sân trả về cho client
 * @param replayed true nếu đây là đơn đã tạo trước đó với cùng Idempotency-Key (không tạo mới);
 *                 controller khi đó trả 200 OK kèm header X-Idempotency-Replayed: true thay vì 201.
 */
public record BookingResult(BookingResponse booking, boolean replayed) {

    public static BookingResult created(BookingResponse booking) {
        return new BookingResult(booking, false);
    }

    public static BookingResult replayed(BookingResponse booking) {
        return new BookingResult(booking, true);
    }
}
