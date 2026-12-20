package com.pitchos.booking.client;

import com.pitchos.booking.dto.PitchResponseDTO;
import com.pitchos.booking.exception.ServiceUnavailableException;
import feign.RetryableException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Map;

/**
 * Lớp chắn giữa nghiệp vụ và hạ tầng gọi Provider.
 *
 * KT2: khi danh bạ Eureka không còn instance nào của pitchos-pitch-service, Spring Cloud LoadBalancer
 * ném IllegalStateException → chuyển thành ServiceUnavailableException để trả 503 sạch sẽ.
 *
 * TH9-10 (NV4) bổ sung cho lệnh đọc an toàn getPitchById:
 *  1. RETRY CÓ KIỂM SOÁT: chỉ thử lại khi KHÔNG KẾT NỐI ĐƯỢC tới instance (Connection refused,
 *     connect timeout, không phân giải được tên máy). Lần gọi sau LoadBalancer Round-Robin chọn
 *     instance còn lại → khách vẫn đặt được sân khi 1 trong 2 instance Pitch vừa tắt.
 *     KHÔNG thử lại khi:
 *       - 404 / 400: lỗi nghiệp vụ, gọi lại vẫn sai;
 *       - read-timeout (Provider chậm): Pitch đã nhận request và đang xử lý, gọi lại chỉ nhân đôi
 *         thời gian chờ của khách (3s → 6s) và dồn thêm tải lên Provider đang quá tải (Kịch bản 4).
 *  2. CIRCUIT BREAKER "pitchService": lỗi hạ tầng lặp lại nhiều lần → mạch OPEN, trả 503 ngay
 *     mà không gọi Provider. Không khai báo fallback: đặt sân không được dùng giá sân giả/cũ.
 *
 * Lệnh ghi POST /api/v1/bookings KHÔNG được retry ở đâu cả: chống trùng bằng Idempotency-Key.
 */
@Slf4j
@Component
public class PitchGateway {

    private static final String SERVICE_ID = "pitchos-pitch-service";
    public static final String CIRCUIT_BREAKER_NAME = "pitchService";

    private final PitchClient pitchClient;
    private final int maxAttempts;
    private final long backoffMs;

    public PitchGateway(PitchClient pitchClient,
                        @Value("${pitchos.pitch-client.retry.max-attempts:2}") int maxAttempts,
                        @Value("${pitchos.pitch-client.retry.backoff-ms:200}") long backoffMs) {
        this.pitchClient = pitchClient;
        this.maxAttempts = Math.max(1, maxAttempts);
        this.backoffMs = Math.max(0, backoffMs);
    }

    @CircuitBreaker(name = CIRCUIT_BREAKER_NAME)
    public PitchResponseDTO getPitchById(Long pitchId) {
        for (int attempt = 1; ; attempt++) {
            try {
                return pitchClient.getPitchById(pitchId);
            } catch (IllegalStateException ex) {
                throw noInstanceAvailable(ex);
            } catch (RetryableException ex) {
                if (!isConnectionFailure(ex) || attempt >= maxAttempts) {
                    throw ex;
                }
                log.warn("Lần gọi {}/{} GET /api/v1/pitches/{} không kết nối được ({}), thử lại sau {}ms",
                        attempt, maxAttempts, pitchId, ex.getMessage(), backoffMs);
                pause();
            }
        }
    }

    public Map<String, Object> getInstanceInfo() {
        try {
            return pitchClient.getInstanceInfo();
        } catch (IllegalStateException ex) {
            throw noInstanceAvailable(ex);
        }
    }

    /**
     * Lỗi xảy ra TRƯỚC khi Provider nhận được request → thử lại an toàn.
     * Read timeout ("Read timed out") không thuộc nhóm này.
     */
    static boolean isConnectionFailure(Throwable ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConnectException
                    || cause instanceof NoRouteToHostException
                    || cause instanceof UnknownHostException) {
                return true;
            }
            if (cause instanceof SocketTimeoutException && cause.getMessage() != null
                    && cause.getMessage().toLowerCase(Locale.ROOT).contains("connect")) {
                return true;
            }
            if (cause.getCause() == cause) {
                break;
            }
        }
        return false;
    }

    private void pause() {
        if (backoffMs == 0) {
            return;
        }
        try {
            Thread.sleep(backoffMs);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new ServiceUnavailableException("Bị ngắt khi chờ thử lại lời gọi " + SERVICE_ID);
        }
    }

    private ServiceUnavailableException noInstanceAvailable(IllegalStateException ex) {
        log.warn("Eureka không còn instance nào của {}: {}", SERVICE_ID, ex.getMessage());
        return new ServiceUnavailableException(
                "Không còn instance nào của " + SERVICE_ID + " trong danh bạ Eureka");
    }
}
