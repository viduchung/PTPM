package com.pitchos.auth.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Bộ lọc gắn Correlation ID xuyên suốt một request và ghi log thời gian xử lý.
 *
 * QUY ƯỚC DÙNG CHUNG TOÀN HỆ THỐNG (Auth, Pitch, Booking) — TH9–10 mục III.1:
 *   1. Đọc header {@code X-Correlation-ID} từ request đến; nếu rỗng/null → tự sinh UUID.
 *   2. Gắn vào SLF4J MDC với key {@code correlationId} để pattern log in ra {@code [cid=...]}.
 *   3. Trả lại header {@code X-Correlation-ID} trong response để client/Feign lan truyền tiếp.
 *   4. Đo thời gian xử lý (ms) và ghi 1 dòng log chuẩn (method, uri, status, durationMs).
 *   5. Bắt buộc gọi {@link MDC#clear()} trong {@code finally} để không rò rỉ cid giữa các
 *      request khi Thread Pool tái sử dụng thread.
 *
 * Đặt {@code @Order(HIGHEST_PRECEDENCE)} để filter chạy trước mọi filter khác (kể cả
 * Spring Security), nhờ đó log của cả chuỗi xử lý đều mang đúng cid.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);

    /** Tên HTTP header thống nhất toàn nhóm. */
    public static final String CORRELATION_ID_HEADER = "X-Correlation-ID";

    /** Key trong SLF4J MDC, khớp với placeholder %X{correlationId} ở application.properties. */
    public static final String MDC_KEY = "correlationId";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String correlationId = request.getHeader(CORRELATION_ID_HEADER);
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }

        MDC.put(MDC_KEY, correlationId);
        // Gắn lại vào response NGAY để client luôn nhận được cid, kể cả khi request bị
        // Spring Security chặn 401/403 trước khi vào Controller.
        response.setHeader(CORRELATION_ID_HEADER, correlationId);

        long start = System.currentTimeMillis();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = System.currentTimeMillis() - start;
            // Chỉ ghi dữ liệu vận hành an toàn: method, uri, status, thời gian. KHÔNG ghi
            // body, Authorization header hay bất kỳ thông tin xác thực nào.
            log.info("HTTP {} {} -> status={} durationMs={}",
                    request.getMethod(), request.getRequestURI(), response.getStatus(), durationMs);
            // Bắt buộc dọn MDC để tránh rò rỉ cid sang request kế tiếp dùng lại thread.
            MDC.clear();
        }
    }
}
