package com.pitchos.booking.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * TH9-10 (NV3, Kịch bản 7) - Gắn Correlation ID cho mọi request vào Booking Service
 * và ghi log thời gian xử lý. Theo quy ước dùng chung mục III.1:
 *   1. Đọc header X-Correlation-ID; nếu thiếu hoặc không hợp lệ thì sinh UUID mới.
 *   2. MDC.put("correlationId", cid) → mọi dòng log trong request in ra [cid=...].
 *   3. Trả lại header X-Correlation-ID cho client.
 *   4. Ghi 1 dòng log: method, uri, status, durationMs.
 *   5. MDC.clear() trong finally để không rò cid sang request khác dùng lại thread.
 *
 * Filter đứng trước Spring Security (HIGHEST_PRECEDENCE) nên cả request bị 401/403 cũng có cid.
 * CorrelationIdFeignInterceptor đọc lại cid trong MDC để gửi tiếp sang Pitch Service.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    public static final String CORRELATION_ID_HEADER = "X-Correlation-ID";
    public static final String MDC_KEY = "correlationId";

    /**
     * Chỉ nhận cid gồm chữ, số, dấu chấm, gạch ngang, gạch dưới, tối đa 100 ký tự.
     * Chặn việc chèn ký tự xuống dòng để làm giả dòng log (log injection).
     */
    private static final Pattern VALID_CORRELATION_ID = Pattern.compile("^[A-Za-z0-9._-]{1,100}$");

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String correlationId = resolveCorrelationId(request.getHeader(CORRELATION_ID_HEADER));

        MDC.put(MDC_KEY, correlationId);
        response.setHeader(CORRELATION_ID_HEADER, correlationId);

        long start = System.currentTimeMillis();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = System.currentTimeMillis() - start;
            log.info("{} {} -> status={} duration={}ms",
                    request.getMethod(), request.getRequestURI(), response.getStatus(), durationMs);
            MDC.clear();
        }
    }

    static String resolveCorrelationId(String headerValue) {
        if (headerValue != null && VALID_CORRELATION_ID.matcher(headerValue).matches()) {
            return headerValue;
        }
        return UUID.randomUUID().toString();
    }
}
