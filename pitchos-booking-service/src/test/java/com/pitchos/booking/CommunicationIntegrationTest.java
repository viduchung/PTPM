package com.pitchos.booking;

import com.pitchos.booking.client.PitchClient;
import com.pitchos.booking.client.PitchGateway;
import com.pitchos.booking.config.CorrelationIdFilter;
import com.pitchos.booking.dto.BookingRequest;
import com.pitchos.booking.dto.BookingResult;
import com.pitchos.booking.dto.PitchResponseDTO;
import com.pitchos.booking.exception.ResourceNotFoundException;
import com.pitchos.booking.repository.BookingRepository;
import com.pitchos.booking.service.BookingService;
import com.pitchos.booking.support.TestTokens;
import feign.Request;
import feign.RequestTemplate;
import feign.RetryableException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.willReturn;
import static org.mockito.BDDMockito.willThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * TH9-10 (NV2 + NV4) - Quan ly giao tiep Booking -> Pitch: Idempotency-Key (KB5), Retry co kiem soat,
 * Circuit Breaker, Correlation ID (KB7) va Actuator probes.
 *
 * Chay Booking Service that tren H2, chi thay PitchClient bang mock de dieu khien tung lan goi
 * (lan 1 loi ket noi, lan 2 thanh cong...). Phan gui header that qua HTTP nam o PitchProviderWireMockTest.
 */
@SpringBootTest
@ActiveProfiles("test")
@DisplayName("TH9-10: Idempotency, Retry, Circuit Breaker, Correlation ID, Actuator")
class CommunicationIntegrationTest {

    private static final long CUSTOMER_ID = 3L;
    private static final long OTHER_CUSTOMER_ID = 7L;
    private static final long PITCH_ID = 1L;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private BookingService bookingService;

    @Autowired
    private CircuitBreakerRegistry circuitBreakerRegistry;

    @Autowired
    private CorrelationIdFilter correlationIdFilter;

    @MockBean
    private PitchClient pitchClient;

    private MockMvc mockMvc;
    private String customerToken;

    @BeforeEach
    void setUp() {
        // webAppContextSetup khong tu gan servlet filter cua ung dung -> them CorrelationIdFilter dung truoc Security
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .addFilters(correlationIdFilter)
                .apply(springSecurity())
                .build();
        bookingRepository.deleteAll();
        circuitBreaker().reset();
        customerToken = TestTokens.bearer(CUSTOMER_ID, "user");
    }

    // ------------------------------------------------------------------
    // KICH BAN 5 - REQUEST LAP / IDEMPOTENCY-KEY
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TC-INT-IDEM-01: gui 2 lan cung Idempotency-Key -> 201 roi 200 + X-Idempotency-Replayed, DB 1 ban ghi")
    void idem01_guiLapCungKhoa() throws Exception {
        givenActivePitch();
        String body = bookingBody(PITCH_ID, "2027-07-01T18:00:00", "2027-07-01T19:30:00");

        MvcResult first = mockMvc.perform(createBooking(customerToken, "idem-kb5-001", body))
                .andExpect(status().isCreated())
                .andExpect(header().doesNotExist("X-Idempotency-Replayed"))
                .andReturn();
        Integer firstId = com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(createBooking(customerToken, "idem-kb5-001", body))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Idempotency-Replayed", "true"))
                .andExpect(jsonPath("$.id").value(firstId))
                .andExpect(jsonPath("$.totalPrice").value(450000.00));

        assertThat(bookingRepository.count()).isEqualTo(1);
        // Lan 2 tra lai don cu, KHONG goi lai Pitch Service
        verify(pitchClient, times(1)).getPitchById(PITCH_ID);
    }

    @Test
    @DisplayName("TC-INT-IDEM-02: cung Idempotency-Key nhung khac pitchId -> 409 Conflict, DB khong them")
    void idem02_cungKhoaKhacNoiDung() throws Exception {
        givenActivePitch();
        given(pitchClient.getPitchById(2L)).willReturn(new PitchResponseDTO(2L, "San 2",
                new BigDecimal("300000.00"), "hoat_dong"));

        mockMvc.perform(createBooking(customerToken, "idem-kb5-002",
                        bookingBody(PITCH_ID, "2027-07-02T18:00:00", "2027-07-02T19:30:00")))
                .andExpect(status().isCreated());

        mockMvc.perform(createBooking(customerToken, "idem-kb5-002",
                        bookingBody(2L, "2027-07-02T18:00:00", "2027-07-02T19:30:00")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Idempotency-Key đã được sử dụng cho yêu cầu khác"));

        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("TC-INT-IDEM-03: khach khac dung lai Idempotency-Key cua nguoi khac -> 409, khong lo don")
    void idem03_khachKhacDungLaiKhoa() throws Exception {
        givenActivePitch();
        String body = bookingBody(PITCH_ID, "2027-07-03T18:00:00", "2027-07-03T19:30:00");

        mockMvc.perform(createBooking(customerToken, "idem-kb5-003", body))
                .andExpect(status().isCreated());

        mockMvc.perform(createBooking(TestTokens.bearer(OTHER_CUSTOMER_ID, "user"), "idem-kb5-003", body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.userId").doesNotExist());

        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("TC-NEG-IDEM-04: Idempotency-Key dai hon 100 ky tu -> 400, khong goi Provider")
    void idem04_khoaKhongHopLe() throws Exception {
        String tooLong = "k".repeat(101);

        mockMvc.perform(createBooking(customerToken, tooLong,
                        bookingBody(PITCH_ID, "2027-07-04T18:00:00", "2027-07-04T19:30:00")))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(pitchClient);
        assertThat(bookingRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC-INT-IDEM-05: 8 request dong thoi cung Idempotency-Key -> 1 don duy nhat, 7 lan tra lai")
    void idem05_guiDongThoiCungKhoa() throws Exception {
        givenActivePitch();
        BookingRequest request = new BookingRequest(PITCH_ID,
                LocalDateTime.parse("2027-07-05T18:00:00"), LocalDateTime.parse("2027-07-05T19:30:00"));
        int threads = 8;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Future<BookingResult>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    return bookingService.createBooking(CUSTOMER_ID, request, "idem-kb5-race");
                }));
            }
            start.countDown();

            int created = 0;
            int replayed = 0;
            Long bookingId = null;
            for (Future<BookingResult> f : results) {
                BookingResult r = f.get();
                if (r.replayed()) {
                    replayed++;
                } else {
                    created++;
                }
                if (bookingId == null) {
                    bookingId = r.booking().getId();
                }
                assertThat(r.booking().getId()).isEqualTo(bookingId);
            }
            assertThat(created).isEqualTo(1);
            assertThat(replayed).isEqualTo(threads - 1);
            assertThat(bookingRepository.count()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("TC-BIZ-IDEM-06: khong gui Idempotency-Key, gui lap -> lan 2 bi chan trung lich 400 (hanh vi cu)")
    void idem06_khongCoKhoa() throws Exception {
        givenActivePitch();
        String body = bookingBody(PITCH_ID, "2027-07-06T18:00:00", "2027-07-06T19:30:00");

        mockMvc.perform(createBooking(customerToken, null, body)).andExpect(status().isCreated());
        mockMvc.perform(createBooking(customerToken, null, body)).andExpect(status().isBadRequest());

        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    // ------------------------------------------------------------------
    // RETRY CO KIEM SOAT CHO GET /api/v1/pitches/{id}
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TC-INT-RETRY-01: lan 1 Connection refused, lan 2 thanh cong -> van dat san 201")
    void retry01_loiKetNoiRoiThanhCong() throws Exception {
        given(pitchClient.getPitchById(PITCH_ID))
                .willThrow(connectionRefused())
                .willReturn(activePitch());

        mockMvc.perform(createBooking(customerToken, null,
                        bookingBody(PITCH_ID, "2027-07-10T18:00:00", "2027-07-10T19:30:00")))
                .andExpect(status().isCreated());

        verify(pitchClient, times(2)).getPitchById(PITCH_ID);
        assertThat(bookingRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("TC-INT-RETRY-02: Provider tra 404 -> KHONG retry, goi dung 1 lan, tra 404")
    void retry02_404KhongRetry() throws Exception {
        willThrow(new ResourceNotFoundException("Không tìm thấy sân bóng với pitchId đã gửi"))
                .given(pitchClient).getPitchById(9999L);

        mockMvc.perform(createBooking(customerToken, null,
                        bookingBody(9999L, "2027-07-11T18:00:00", "2027-07-11T19:30:00")))
                .andExpect(status().isNotFound());

        verify(pitchClient, times(1)).getPitchById(9999L);
    }

    @Test
    @DisplayName("TC-INT-RETRY-03: read timeout (Provider cham) -> KHONG retry, 503, DB sach")
    void retry03_readTimeoutKhongRetry() throws Exception {
        willThrow(readTimeout()).given(pitchClient).getPitchById(anyLong());

        mockMvc.perform(createBooking(customerToken, null,
                        bookingBody(PITCH_ID, "2027-07-12T18:00:00", "2027-07-12T19:30:00")))
                .andExpect(status().isServiceUnavailable());

        verify(pitchClient, times(1)).getPitchById(PITCH_ID);
        assertThat(bookingRepository.count()).isZero();
    }

    @Test
    @DisplayName("TC-INT-RETRY-04: ca 2 lan deu Connection refused -> dung sau 2 lan, 503, DB sach")
    void retry04_hetLuotRetry() throws Exception {
        willThrow(connectionRefused()).given(pitchClient).getPitchById(anyLong());

        mockMvc.perform(createBooking(customerToken, null,
                        bookingBody(PITCH_ID, "2027-07-13T18:00:00", "2027-07-13T19:30:00")))
                .andExpect(status().isServiceUnavailable());

        verify(pitchClient, times(2)).getPitchById(PITCH_ID);
        assertThat(bookingRepository.count()).isZero();
    }

    // ------------------------------------------------------------------
    // CIRCUIT BREAKER "pitchService"
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TC-INT-CB-01: 5 lan loi ha tang -> OPEN (503 khong goi Provider) -> HALF_OPEN -> CLOSED")
    void cb01_chuyenTrangThaiMach() throws Exception {
        willThrow(connectionRefused()).given(pitchClient).getPitchById(anyLong());
        String body = bookingBody(PITCH_ID, "2027-07-20T18:00:00", "2027-07-20T19:30:00");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(createBooking(customerToken, null, body))
                    .andExpect(status().isServiceUnavailable());
        }
        assertThat(circuitBreaker().getState()).isEqualTo(CircuitBreaker.State.OPEN);
        // 5 lan x 2 lan goi (co retry) = 10 lan goi Provider
        verify(pitchClient, times(10)).getPitchById(PITCH_ID);

        // Mach OPEN: tra 503 ngay, KHONG goi them Provider
        mockMvc.perform(createBooking(customerToken, null, body))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message")
                        .value("Dịch vụ quản lý sân đang tạm ngắt do lỗi liên tục. Vui lòng thử lại sau!"));
        verify(pitchClient, times(10)).getPitchById(PITCH_ID);

        // Het thoi gian cho (15s trong cau hinh that) -> HALF_OPEN; Provider da hoi phuc
        circuitBreaker().transitionToHalfOpenState();
        willReturn(activePitch()).given(pitchClient).getPitchById(anyLong());

        mockMvc.perform(createBooking(customerToken, null, body)).andExpect(status().isCreated());
        mockMvc.perform(createBooking(customerToken, null,
                        bookingBody(PITCH_ID, "2027-07-21T18:00:00", "2027-07-21T19:30:00")))
                .andExpect(status().isCreated());

        assertThat(circuitBreaker().getState()).isEqualTo(CircuitBreaker.State.CLOSED);
    }

    @Test
    @DisplayName("TC-INT-CB-02: 404 la loi nghiep vu -> khong lam mo mach")
    void cb02_404KhongMoMach() throws Exception {
        willThrow(new ResourceNotFoundException("Không tìm thấy sân bóng với pitchId đã gửi"))
                .given(pitchClient).getPitchById(anyLong());

        for (int i = 0; i < 6; i++) {
            mockMvc.perform(createBooking(customerToken, null,
                            bookingBody(9999L, "2027-07-22T18:00:00", "2027-07-22T19:30:00")))
                    .andExpect(status().isNotFound());
        }
        assertThat(circuitBreaker().getState()).isEqualTo(CircuitBreaker.State.CLOSED);
    }

    // ------------------------------------------------------------------
    // KICH BAN 7 - CORRELATION ID
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TC-OBS-CID-01: gui X-Correlation-ID -> response tra dung ID, MDC co ID luc goi Provider")
    void cid01_giuNguyenCorrelationId() throws Exception {
        AtomicReference<String> cidSeenByFeignCall = new AtomicReference<>();
        given(pitchClient.getPitchById(PITCH_ID)).willAnswer(inv -> {
            cidSeenByFeignCall.set(MDC.get(CorrelationIdFilter.MDC_KEY));
            return activePitch();
        });

        mockMvc.perform(createBooking(customerToken, null,
                                bookingBody(PITCH_ID, "2027-07-30T18:00:00", "2027-07-30T19:30:00"))
                        .header("X-Correlation-ID", "trace-demo-001"))
                .andExpect(status().isCreated())
                .andExpect(header().string("X-Correlation-ID", "trace-demo-001"));

        // CorrelationIdFeignInterceptor doc chinh gia tri nay de gui sang Pitch Service
        assertThat(cidSeenByFeignCall.get()).isEqualTo("trace-demo-001");
        // Ket thuc request phai xoa MDC, khong ro sang request khac
        assertThat(MDC.get(CorrelationIdFilter.MDC_KEY)).isNull();
    }

    @Test
    @DisplayName("TC-OBS-CID-02: khong gui X-Correlation-ID -> Booking tu sinh UUID va tra ve")
    void cid02_tuSinhCorrelationId() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID",
                        org.hamcrest.Matchers.matchesPattern("[0-9a-f-]{36}")));
    }

    @Test
    @DisplayName("TC-OBS-CID-03: X-Correlation-ID chua ky tu la -> bi thay bang UUID (chong gia mao log)")
    void cid03_correlationIdKhongHopLe() throws Exception {
        mockMvc.perform(get("/actuator/health").header("X-Correlation-ID", "abc def<script>"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID",
                        org.hamcrest.Matchers.matchesPattern("[0-9a-f-]{36}")));
    }

    @Test
    @DisplayName("TC-OBS-CID-04: request bi 401 van co X-Correlation-ID (filter dung truoc Security)")
    void cid04_coCidKhi401() throws Exception {
        mockMvc.perform(post("/api/v1/bookings")
                        .header("X-Correlation-ID", "trace-401")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(PITCH_ID, "2027-07-31T18:00:00", "2027-07-31T19:30:00")))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("X-Correlation-ID", "trace-401"));
    }

    // ------------------------------------------------------------------
    // ACTUATOR: LIVENESS / READINESS / METRICS
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TC-OBS-01: liveness, readiness, metrics goi duoc khong can token")
    void obs01_probesVaMetrics() throws Exception {
        mockMvc.perform(get("/actuator/health/liveness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        mockMvc.perform(get("/actuator/health/readiness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        mockMvc.perform(get("/actuator/metrics/jvm.memory.used"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("jvm.memory.used"));
    }

    @Test
    @DisplayName("TC-OBS-02: /actuator/env KHONG duoc mo (tranh lo JWT_SECRET, mat khau DB)")
    void obs02_envKhongMo() throws Exception {
        mockMvc.perform(get("/actuator/env").header(HttpHeaders.AUTHORIZATION, customerToken))
                .andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------

    private CircuitBreaker circuitBreaker() {
        return circuitBreakerRegistry.circuitBreaker(PitchGateway.CIRCUIT_BREAKER_NAME);
    }

    private void givenActivePitch() {
        given(pitchClient.getPitchById(PITCH_ID)).willReturn(activePitch());
    }

    private PitchResponseDTO activePitch() {
        return new PitchResponseDTO(PITCH_ID, "San Bong Dai Hoc The Thao (San 5)",
                new BigDecimal("300000.00"), "hoat_dong");
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder createBooking(
            String token, String idempotencyKey, String body) {
        var builder = post("/api/v1/bookings")
                .header(HttpHeaders.AUTHORIZATION, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body);
        if (idempotencyKey != null) {
            builder.header("Idempotency-Key", idempotencyKey);
        }
        return builder;
    }

    private String bookingBody(long pitchId, String startTime, String endTime) {
        return "{\"pitchId\":" + pitchId
                + ",\"startTime\":\"" + startTime
                + "\",\"endTime\":\"" + endTime + "\"}";
    }

    private static Request feignRequest() {
        return Request.create(Request.HttpMethod.GET,
                "http://pitchos-pitch-service/api/v1/pitches/1",
                Collections.emptyMap(), null, StandardCharsets.UTF_8, new RequestTemplate());
    }

    /** Ngoai le Feign nem ra khi instance Pitch da tat: Connection refused. */
    private static RetryableException connectionRefused() {
        return retryable(new ConnectException("Connection refused: connect"));
    }

    /** Ngoai le Feign nem ra khi Provider nhan request nhung tra loi qua read-timeout 3s. */
    private static RetryableException readTimeout() {
        return retryable(new SocketTimeoutException("Read timed out"));
    }

    private static RetryableException retryable(IOException cause) {
        return new RetryableException(-1, cause.getMessage(), Request.HttpMethod.GET,
                cause, (Long) null, feignRequest());
    }
}
