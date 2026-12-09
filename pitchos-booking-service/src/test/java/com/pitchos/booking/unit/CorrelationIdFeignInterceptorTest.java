package com.pitchos.booking.unit;

import com.pitchos.booking.client.CorrelationIdFeignInterceptor;
import feign.RequestTemplate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("CorrelationIdFeignInterceptor: gan X-Correlation-ID cho loi goi Feign")
class CorrelationIdFeignInterceptorTest {

    private final CorrelationIdFeignInterceptor interceptor = new CorrelationIdFeignInterceptor();

    @AfterEach
    void clearMdc() {
        MDC.clear();
    }

    @Test
    @DisplayName("MDC co correlationId -> header X-Correlation-ID mang dung gia tri")
    void ganHeaderTuMdc() {
        MDC.put("correlationId", "trace-demo-001");
        RequestTemplate template = new RequestTemplate();

        interceptor.apply(template);

        assertThat(template.headers().get("X-Correlation-ID")).containsExactly("trace-demo-001");
    }

    @Test
    @DisplayName("MDC khong co correlationId -> khong gan header rong")
    void khongCoMdc() {
        RequestTemplate template = new RequestTemplate();

        interceptor.apply(template);

        assertThat(template.headers()).doesNotContainKey("X-Correlation-ID");
    }
}
