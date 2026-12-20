package com.pitchos.pitch.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Bộ lọc gắn Correlation ID xuyên suốt một request và ghi log thời gian xử lý trên Provider Pitch Service.
 *
 * Quy ước dùng chung toàn hệ thống (TH9–10 Mục III.1):
 *   1. Đọc header X-Correlation-ID do Booking Service (Feign) hoặc Client gửi sang; nếu rỗng/null thì tự sinh UUID.
 *   2. Gắn vào SLF4J MDC với key "correlationId" để pattern log in ra [cid=...].
 *   3. Gắn ngược lại vào HTTP Response header X-Correlation-ID.
 *   4. Đo durationMs và ghi log chuẩn kèm instanceId: [instance={}] {} {} -> status={} duration={}ms.
 *   5. Gọi MDC.clear() trong khối finally để tránh rò rỉ giữa các thread trong Thread Pool.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);

    public static final String CORRELATION_ID_HEADER = "X-Correlation-ID";
    public static final String MDC_KEY = "correlationId";

    @Value("${INSTANCE_ID:${pitchos.instance-id:pitch-default}}")
    private String instanceId;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String correlationId = request.getHeader(CORRELATION_ID_HEADER);
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }

        MDC.put(MDC_KEY, correlationId);
        response.setHeader(CORRELATION_ID_HEADER, correlationId);

        long start = System.currentTimeMillis();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = System.currentTimeMillis() - start;
            log.info("[instance={}] {} {} -> status={} duration={}ms",
                    instanceId, request.getMethod(), request.getRequestURI(), response.getStatus(), durationMs);
            MDC.clear();
        }
    }
}
