package com.pitchos.booking.client;

import com.pitchos.booking.config.CorrelationIdFilter;
import feign.RequestInterceptor;
import feign.RequestTemplate;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

/**
 * TH9-10 (Kịch bản 7) - Truyền X-Correlation-ID từ Booking sang Pitch Service.
 *
 * Feign gọi đồng bộ trên cùng thread với request đang xử lý, nên MDC vẫn còn cid
 * do CorrelationIdFilter gắn. Interceptor đọc lại và đính kèm vào header của lời gọi Feign;
 * CorrelationIdFilter phía Pitch nhận đúng cid này → log 2 service khớp [cid=...].
 */
@Component
public class CorrelationIdFeignInterceptor implements RequestInterceptor {

    @Override
    public void apply(RequestTemplate template) {
        String correlationId = MDC.get(CorrelationIdFilter.MDC_KEY);
        if (correlationId != null && !correlationId.isBlank()) {
            template.header(CorrelationIdFilter.CORRELATION_ID_HEADER, correlationId);
        }
    }
}
