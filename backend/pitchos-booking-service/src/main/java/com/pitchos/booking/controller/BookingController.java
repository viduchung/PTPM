package com.pitchos.booking.controller;

import com.pitchos.booking.dto.BookingRequest;
import com.pitchos.booking.dto.BookingResponse;
import com.pitchos.booking.dto.BookingResult;
import com.pitchos.booking.dto.UpdateStatusRequest;
import com.pitchos.booking.entity.BookingStatus;
import com.pitchos.booking.exception.BadRequestException;
import com.pitchos.booking.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    public static final String IDEMPOTENCY_KEY_HEADER = "Idempotency-Key";
    public static final String IDEMPOTENCY_REPLAYED_HEADER = "X-Idempotency-Replayed";

    /** Idempotency-Key: 1-100 ký tự, khớp độ dài cột idempotency_key VARCHAR(100). */
    private static final Pattern VALID_IDEMPOTENCY_KEY = Pattern.compile("^[A-Za-z0-9._:-]{1,100}$");

    /**
     * Khách hàng đặt sân → 201 Created. userId lấy từ JWT Token.
     *
     * TH9-10 (Kịch bản 5): header tùy chọn Idempotency-Key. Gửi lặp cùng khóa và cùng nội dung
     * → 200 OK + X-Idempotency-Replayed: true, trả lại đúng đơn cũ, không tạo bản ghi mới.
     * Cùng khóa nhưng khác nội dung hoặc khác người → 409 Conflict.
     */
    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
            @AuthenticationPrincipal Long userId,
            @RequestHeader(value = IDEMPOTENCY_KEY_HEADER, required = false) String idempotencyKey,
            @Valid @RequestBody BookingRequest request) {
        if (idempotencyKey != null && !VALID_IDEMPOTENCY_KEY.matcher(idempotencyKey).matches()) {
            throw new BadRequestException(
                    "Idempotency-Key chỉ gồm chữ, số, dấu . _ : - và dài 1-100 ký tự");
        }

        BookingResult result = bookingService.createBooking(userId, request, idempotencyKey);
        if (result.replayed()) {
            return ResponseEntity.ok()
                    .header(IDEMPOTENCY_REPLAYED_HEADER, "true")
                    .body(result.booking());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result.booking());
    }

    /** Danh sách đơn đặt của khách hàng hiện tại → 200 OK. */
    @GetMapping("/my-bookings")
    public ResponseEntity<List<BookingResponse>> getMyBookings(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(bookingService.getMyBookings(userId));
    }

    /** Danh sách đơn đặt cho Chủ sân / Admin (lọc tùy chọn theo status & pitchIds) → 200 OK. */
    @GetMapping
    public ResponseEntity<List<BookingResponse>> getAllBookings(
            @RequestParam(value = "status", required = false) BookingStatus status,
            @RequestParam(value = "pitchIds", required = false) List<Long> pitchIds) {
        return ResponseEntity.ok(bookingService.getAllBookings(status, pitchIds));
    }

    /**
     * KT2 (TC03) - Kiểm tra cân bằng tải qua Consumer: Booking gọi sang Provider theo Service ID
     * và trả về thông tin instance Pitch mà Spring Cloud LoadBalancer vừa chọn.
     * Gửi 20 request liên tiếp vào endpoint này để lập bảng phân phối giữa 2 instance (8082 / 8084).
     * Endpoint công khai (không cần token) để chạy được bằng Postman Collection Runner.
     */
    @GetMapping("/pitch-instance")
    public ResponseEntity<Map<String, Object>> getServingPitchInstance() {
        return ResponseEntity.ok(bookingService.getServingPitchInstance());
    }

    /** Chủ sân duyệt / từ chối đơn → 200 OK. */
    @PatchMapping("/{id}/status")
    public ResponseEntity<BookingResponse> updateStatus(@PathVariable("id") Long id,
                                                        @Valid @RequestBody UpdateStatusRequest request) {
        return ResponseEntity.ok(bookingService.updateStatus(id, request.getStatus()));
    }
}
