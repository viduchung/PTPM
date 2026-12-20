package com.pitchos.booking.exception;

import com.pitchos.booking.dto.ErrorResponse;
import feign.FeignException;
import feign.RetryableException;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * Provider không gọi được: tắt tiến trình / mất mạng / quá thời gian chờ (timeout)
     * → Feign ném RetryableException hoặc FeignException.
     * Quy về 503 thay vì để lỗi 500, Booking Service vẫn sống bình thường
     * (ngăn sụp đổ dây chuyền - Cascading Failure). KT2: IT04, IT05.
     */
    @ExceptionHandler({FeignException.class, RetryableException.class})
    public ResponseEntity<ErrorResponse> handleFeignFailure(FeignException ex) {
        log.warn("Không gọi được Pitch Service (status Feign = {}): {}", ex.status(), ex.getMessage());
        return build(HttpStatus.SERVICE_UNAVAILABLE,
                "Dịch vụ quản lý sân hiện không khả dụng. Vui lòng thử lại sau!");
    }

    /**
     * Toàn bộ instance Provider đã rời khỏi danh bạ Eureka: Spring Cloud LoadBalancer
     * không còn địa chỉ nào để gọi ("No instances available for pitchos-pitch-service").
     * Đây vẫn là tình huống Provider sập → 503, không phải lỗi lập trình 500. KT2: IT04.
     */
    @ExceptionHandler(ServiceUnavailableException.class)
    public ResponseEntity<ErrorResponse> handleServiceUnavailable(ServiceUnavailableException ex) {
        log.warn("Không còn instance Provider khả dụng: {}", ex.getMessage());
        return build(HttpStatus.SERVICE_UNAVAILABLE,
                "Dịch vụ quản lý sân hiện không khả dụng. Vui lòng thử lại sau!");
    }

    /**
     * Provider trả 200 nhưng dữ liệu không dùng được (đơn giá null hoặc <= 0)
     * → 502 Bad Gateway: lỗi nằm ở dữ liệu dịch vụ phía sau, không phải lỗi của người dùng.
     * KT2: IT03.
     */
    @ExceptionHandler(BadGatewayException.class)
    public ResponseEntity<ErrorResponse> handleBadGateway(BadGatewayException ex) {
        log.error("Dữ liệu nhận từ Pitch Service không hợp lệ: {}", ex.getMessage());
        return build(HttpStatus.BAD_GATEWAY, ex.getMessage());
    }

    /**
     * TH9-10 (NV4) - Circuit Breaker "pitchService" đang OPEN: Booking từ chối ngay, không gọi Provider
     * (không chờ timeout, không dồn thêm tải lên Pitch đang lỗi). Vẫn là 503, không có fallback giá giả.
     */
    @ExceptionHandler(CallNotPermittedException.class)
    public ResponseEntity<ErrorResponse> handleCircuitOpen(CallNotPermittedException ex) {
        log.warn("Circuit Breaker đang mở, từ chối gọi Pitch Service: {}", ex.getMessage());
        return build(HttpStatus.SERVICE_UNAVAILABLE,
                "Dịch vụ quản lý sân đang tạm ngắt do lỗi liên tục. Vui lòng thử lại sau!");
    }

    /** TH9-10 (Kịch bản 5) - Idempotency-Key đã dùng cho yêu cầu khác → 409. */
    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ErrorResponse> handleConflict(ConflictException ex) {
        return build(HttpStatus.CONFLICT, ex.getMessage());
    }

    /**
     * Lưới an toàn: ràng buộc UNIQUE của CSDL bị vi phạm mà tầng nghiệp vụ chưa xử lý
     * → 409 sạch sẽ, không trả 500 trần và không lộ câu SQL ra ngoài.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrity(DataIntegrityViolationException ex) {
        log.warn("Vi phạm ràng buộc dữ liệu: {}", ex.getMostSpecificCause().getMessage());
        return build(HttpStatus.CONFLICT, "Dữ liệu bị trùng hoặc xung đột với yêu cầu trước đó");
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(ResourceNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> handleBadRequest(BadRequestException ex) {
        return build(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(TooManyRequestsException.class)
    public ResponseEntity<ErrorResponse> handleTooManyRequests(TooManyRequestsException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header("Retry-After", String.valueOf(ex.getRetryAfterSeconds()))
                .body(ErrorResponse.of(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().get(0).getDefaultMessage();
        return build(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException ex) {
        return build(HttpStatus.BAD_REQUEST, "Dữ liệu gửi lên không đúng định dạng");
    }

    private ResponseEntity<ErrorResponse> build(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(ErrorResponse.of(status, message));
    }
}
