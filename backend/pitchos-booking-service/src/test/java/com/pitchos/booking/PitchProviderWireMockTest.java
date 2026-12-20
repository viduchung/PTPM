package com.pitchos.booking;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.pitchos.booking.client.PitchGateway;
import com.pitchos.booking.config.CorrelationIdFilter;
import com.pitchos.booking.repository.BookingRepository;
import com.pitchos.booking.support.TestTokens;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * TH9-10 - Kiem thu tich hop qua HTTP THAT: Booking -> OpenFeign -> Spring Cloud LoadBalancer -> WireMock.
 *
 * WireMock dong vai Pitch Service (Provider) tai 1 cong ngau nhien. Service ID "pitchos-pitch-service"
 * duoc khai bao qua SimpleDiscoveryClient (thay cho Eureka khi test), nen Feign, interceptor,
 * CustomErrorDecoder, timeout 2s/3s va retry deu chay nhu that.
 */
@SpringBootTest
@ActiveProfiles("test")
@DisplayName("TH9-10: Feign goi Pitch gia lap bang WireMock (CID, timeout, 404 khong retry)")
class PitchProviderWireMockTest {

    private static final WireMockServer PITCH_PROVIDER = new WireMockServer(options().dynamicPort());

    static {
        PITCH_PROVIDER.start();
    }

    @DynamicPropertySource
    static void pitchServiceInstance(DynamicPropertyRegistry registry) {
        registry.add("spring.cloud.discovery.client.simple.instances.pitchos-pitch-service[0].uri",
                () -> "http://localhost:" + PITCH_PROVIDER.port());
    }

    @AfterAll
    static void stopProvider() {
        PITCH_PROVIDER.stop();
    }

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private CircuitBreakerRegistry circuitBreakerRegistry;

    @Autowired
    private CorrelationIdFilter correlationIdFilter;

    private MockMvc mockMvc;
    private String customerToken;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .addFilters(correlationIdFilter)
                .apply(springSecurity())
                .build();
        bookingRepository.deleteAll();
        circuitBreakerRegistry.circuitBreaker(PitchGateway.CIRCUIT_BREAKER_NAME).reset();
        PITCH_PROVIDER.resetAll();
        customerToken = TestTokens.bearer(3L, "user");
    }

    @Test
    @DisplayName("TC-INT-CID: X-Correlation-ID: trace-demo-001 di tu client -> Booking -> Pitch va quay ve client")
    void correlationIdDuocGuiSangPitch() throws Exception {
        PITCH_PROVIDER.stubFor(com.github.tomakehurst.wiremock.client.WireMock.get(urlEqualTo("/api/v1/pitches/1"))
                .willReturn(okJson(pitchJson(1, "300000.00", "hoat_dong"))));

        mockMvc.perform(booking(1, "2027-08-01T18:00:00", "2027-08-01T19:30:00")
                        .header("X-Correlation-ID", "trace-demo-001"))
                .andExpect(status().isCreated())
                .andExpect(header().string("X-Correlation-ID", "trace-demo-001"))
                .andExpect(jsonPath("$.totalPrice").value(450000.00));

        // Pitch (WireMock) nhan dung header do CorrelationIdFeignInterceptor gan
        PITCH_PROVIDER.verify(1, getRequestedFor(urlEqualTo("/api/v1/pitches/1"))
                .withHeader("X-Correlation-ID", equalTo("trace-demo-001")));
    }

    @Test
    @DisplayName("TC-INT-DELAY: Pitch tre 5s > read-timeout 3s -> 503 sau ~3s, khong retry, DB khong co ban ghi")
    void providerChamBiCatTimeout() throws Exception {
        PITCH_PROVIDER.stubFor(com.github.tomakehurst.wiremock.client.WireMock.get(urlEqualTo("/api/v1/pitches/1"))
                .willReturn(okJson(pitchJson(1, "300000.00", "hoat_dong")).withFixedDelay(5000)));

        long start = System.currentTimeMillis();
        mockMvc.perform(booking(1, "2027-08-02T18:00:00", "2027-08-02T19:30:00"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value(503));
        long elapsedMs = System.currentTimeMillis() - start;

        // Cat dung read-timeout 3000ms, khong doi het 5s cua Provider va khong nhan doi do retry
        assertThat(elapsedMs).isBetween(2_900L, 4_500L);
        PITCH_PROVIDER.verify(1, getRequestedFor(urlEqualTo("/api/v1/pitches/1")));
        assertThat(bookingRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC-INT-404: Pitch tra 404 that -> CustomErrorDecoder -> 404, goi dung 1 lan (khong retry)")
    void sanKhongTonTaiKhongRetry() throws Exception {
        PITCH_PROVIDER.stubFor(com.github.tomakehurst.wiremock.client.WireMock.get(urlEqualTo("/api/v1/pitches/9999"))
                .willReturn(aResponse().withStatus(404)));

        mockMvc.perform(booking(9999, "2027-08-03T18:00:00", "2027-08-03T19:30:00"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy sân bóng với pitchId đã gửi"));

        PITCH_PROVIDER.verify(1, getRequestedFor(urlEqualTo("/api/v1/pitches/9999")));
        assertThat(bookingRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC-INT-502: Pitch tra pricePerHour = 0 -> 502 Bad Gateway, DB sach")
    void donGiaKhongHopLe() throws Exception {
        PITCH_PROVIDER.stubFor(com.github.tomakehurst.wiremock.client.WireMock.get(urlEqualTo("/api/v1/pitches/1"))
                .willReturn(okJson(pitchJson(1, "0", "hoat_dong"))));

        mockMvc.perform(booking(1, "2027-08-04T18:00:00", "2027-08-04T19:30:00"))
                .andExpect(status().isBadGateway());

        assertThat(bookingRepository.count()).isZero();
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder booking(
            long pitchId, String startTime, String endTime) {
        return post("/api/v1/bookings")
                .header(HttpHeaders.AUTHORIZATION, customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pitchId\":" + pitchId + ",\"startTime\":\"" + startTime
                        + "\",\"endTime\":\"" + endTime + "\"}");
    }

    private static String pitchJson(long id, String price, String status) {
        return "{\"id\":" + id + ",\"name\":\"San 5\",\"pitchType\":\"san_5\",\"pricePerHour\":" + price
                + ",\"status\":\"" + status + "\"}";
    }
}
