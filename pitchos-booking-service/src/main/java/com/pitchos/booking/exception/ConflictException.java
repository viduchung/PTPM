package com.pitchos.booking.exception;

/**
 * TH9-10 (Kịch bản 5) - Idempotency-Key đã được dùng cho một yêu cầu khác
 * (khác người đặt, khác sân hoặc khác khung giờ) → 409 Conflict.
 */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
