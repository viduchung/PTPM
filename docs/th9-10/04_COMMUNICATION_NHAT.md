# 🔗 BÁO CÁO QUẢN LÝ GIAO TIẾP DỊCH VỤ BOOKING → PITCH (NHẬT)
## BÀI THỰC HÀNH 9–10 — HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN (PITCHOS)

> **Người phụ trách:** NHẬT (Consumer `pitchos-booking-service`, giao tiếp liên dịch vụ, Postman)
> **Nhánh Git:** `nhat-ngu`
> **Phạm vi:** Nhiệm vụ **NV4** (8 nội dung quản lý giao tiếp), **NV2** (Automated Tests Booking + Postman), minh chứng **KB1, KB2, KB5, KB7**, phối hợp **KB4**.

---

## 1. TỔNG QUAN THAY ĐỔI MÃ NGUỒN

| Thành phần | File | Mục đích |
|---|---|---|
| Actuator, log, retry, Circuit Breaker | `pitchos-booking-service/src/main/resources/application.properties` | Mở `health,info,metrics`; tách `liveness` (`livenessState`) và `readiness` (`readinessState,db`); log `[cid=...]`; cấu hình retry (2 lần gọi, nghỉ 200ms) và Circuit Breaker `pitchService` |
| Thư viện | `pitchos-booking-service/pom.xml` | `resilience4j-spring-boot3` + `spring-boot-starter-aop` (Circuit Breaker); `wiremock-standalone` (chỉ để test) |
| Bảo mật | `security/SecurityConfig.java` | `permitAll()` cho `/actuator/health/**`, `/actuator/metrics/**`; các endpoint Actuator khác không được mở |
| Correlation ID | `config/CorrelationIdFilter.java` (mới) | Đọc/sinh `X-Correlation-ID`, `MDC.put("correlationId")`, trả header, log `METHOD URI -> status duration`, `MDC.clear()` trong `finally` |
| Truyền cid sang Pitch | `client/CorrelationIdFeignInterceptor.java` (mới) | Gắn `X-Correlation-ID` vào mọi lời gọi Feign |
| Retry + Circuit Breaker | `client/PitchGateway.java` | Retry có kiểm soát cho `getPitchById`; `@CircuitBreaker(name = "pitchService")`, không fallback |
| Idempotency | `entity/Booking.java`, `repository/BookingRepository.java`, `service/BookingService.java`, `controller/BookingController.java`, `dto/BookingResult.java` (mới), `exception/ConflictException.java` (mới) | Cột `idempotency_key`, header `Idempotency-Key`, trả lại đơn cũ (`200` + `X-Idempotency-Replayed`) hoặc `409` |
| Xử lý lỗi | `exception/GlobalExceptionHandler.java` | Thêm `409` (khóa dùng sai, vi phạm UNIQUE) và `503` khi mạch đang mở |
| Test | `CommunicationIntegrationTest.java`, `PitchProviderWireMockTest.java`, `unit/BookingServiceIdempotencyTest.java`, `unit/CorrelationIdFeignInterceptorTest.java` (đều mới) | 27 test mới |
| Postman | `postman/collection.json` | 7 thư mục theo 7 kịch bản, 50 request đều có `pm.test` |
| Hợp đồng API | `docs/api/api-contract.md` | Header mới, mã `409`, bảng API cần/không cần `Idempotency-Key`, retry, Circuit Breaker |

> **Sửa kèm một lỗi có sẵn trên `main`:** `docker-compose.yml` (Linh) đã chuyển healthcheck của `pitchos-booking-service` sang `/actuator/health/readiness`, nhưng Booking trước đây chưa mở endpoint này nên container Booking không bao giờ đạt `healthy`. Sau thay đổi ở nhánh này, endpoint đã có và trả `UP`.

---

## 2. KẾT QUẢ CHẠY AUTOMATED TESTS

```powershell
cd pitchos-booking-service
mvn test
```

Kết quả thực tế (2026-12-09):

```text
[INFO] Tests run: 18, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.CommunicationIntegrationTest
[INFO] Tests run: 11, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.IntegrationErrorHandlingTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.PitchProviderWireMockTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.SecurityRbacTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.unit.BookingServiceIdempotencyTest
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.unit.CorrelationIdFeignInterceptorTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.unit.CustomErrorDecoderTest
[INFO] Tests run: 44, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

**17 test KT2 giữ xanh + 27 test mới = 44/44 PASS.**

Hai cách kiểm thử bổ trợ nhau:
- `CommunicationIntegrationTest`: chạy Booking thật (Security, JPA trên H2, GlobalExceptionHandler), chỉ thay `PitchClient` bằng mock để điều khiển từng lần gọi (lần 1 lỗi kết nối, lần 2 thành công...).
- `PitchProviderWireMockTest`: **gọi HTTP thật** qua OpenFeign → Spring Cloud LoadBalancer → WireMock (đóng vai Pitch). Kiểm chứng header thật đi trên dây, timeout thật 3s, `CustomErrorDecoder` thật.

---

## 3. BẢNG PHÂN TÍCH 8 VẤN ĐỀ GIAO TIẾP

| # | Vấn đề | Rủi ro trên PitchOS | Quyết định | Cấu hình / Code | Bằng chứng kiểm thử |
|:-:|---|---|---|---|---|
| 1 | **API Contract** | Linh đổi tên trường `pricePerHour` / `status` → Booking đọc `null`, tính sai tiền | Chốt hợp đồng bằng văn bản; Booking chỉ phụ thuộc 3 trường `id`, `pricePerHour`, `status`; đổi tên = breaking change phải báo nhóm | `docs/api/api-contract.md` mục 2, 3, 4, 6 | Postman `2.2`, `2.3` kiểm đúng hợp đồng trên cả 2 instance; `TC-INT-502` (giá `0` → `502`) |
| 2 | **Timeout** | Pitch treo → thread của Booking chờ mãi → Booking cạn thread, sập dây chuyền | Giữ `connect-timeout=2000ms`, `read-timeout=3000ms` | `spring.cloud.openfeign.client.config.pitchos-pitch-service.*` | `TC-INT-DELAY`: Pitch trễ 5s → Booking trả `503` sau **3017ms**, DB 0 bản ghi |
| 3 | **Error Handling** | Lỗi Provider lộ ra thành `500` mơ hồ, khách không biết lỗi do ai | Phân loại rõ: `404` sân không có, `400` sân bảo trì / trùng lịch, `409` khóa dùng sai, `502` dữ liệu Provider sai, `503` Provider không gọi được | `CustomErrorDecoder`, `GlobalExceptionHandler` | IT02, IT03a/b/c, IT04, IT05, `TC-INT-404`, `TC-INT-502`, `TC-INT-IDEM-02` |
| 4 | **Retry** | Không retry: 1 instance vừa tắt mà Eureka chưa xóa → khách bị `503` dù instance kia vẫn sống. Retry mù quáng: nhân đôi thời gian chờ và dồn tải khi Pitch đang chậm; retry `POST` thì đặt trùng sân | **Chỉ** retry lệnh đọc `GET /api/v1/pitches/{id}`, **chỉ** khi không kết nối được, tổng **2 lần gọi**, nghỉ **200ms**. Không retry `404`/`400`/`502`, **không retry read-timeout**, không bao giờ retry `POST` | `PitchGateway.getPitchById` + `pitchos.pitch-client.retry.*` | `TC-INT-RETRY-01` (refused → thành công, 2 lần gọi), `RETRY-02` (404 gọi 1 lần), `RETRY-03` (read timeout gọi 1 lần), `RETRY-04` (dừng sau 2 lần) |
| 5 | **Fallback** | Trả giá mặc định / giá cache cũ khi Pitch lỗi: sân vừa tăng giá → thu sai tiền; sân vừa chuyển `bao_tri` → khách đặt nhầm sân hỏng | **Không dùng fallback** cho đặt sân. Fail-fast `503`, khách thử lại sau | `@CircuitBreaker` **không** khai báo `fallbackMethod` | IT04, `TC-INT-RETRY-04`, `TC-INT-CB-01`: lỗi đều ra `503`, DB không có bản ghi |
| 6 | **Idempotency** | Khách bấm "Đặt sân" 2 lần, mạng chập chờn client gửi lại → 2 đơn | Header `Idempotency-Key` + cột `idempotency_key UNIQUE`. Lặp đúng → `200` + đơn cũ; dùng khóa sai → `409`; ghi đồng thời → UNIQUE chặn, đọc lại đơn thắng | `BookingController`, `BookingService.createBooking(..., idempotencyKey)` | `TC-INT-IDEM-01..06`, `BookingServiceIdempotencyTest` |
| 7 | **Correlation ID** | Lỗi xảy ra giữa 2 service, không biết dòng log nào của Pitch thuộc request nào của Booking | `X-Correlation-ID` đọc/sinh ở filter, đưa vào MDC, Feign chuyển tiếp sang Pitch | `CorrelationIdFilter`, `CorrelationIdFeignInterceptor`, `logging.pattern.console` | `TC-INT-CID` (WireMock nhận đúng `trace-demo-001`), `TC-OBS-CID-01..04` |
| 8 | **Circuit Breaker** | Pitch sập kéo dài: mỗi request vẫn chờ timeout (tới 4,2s) rồi mới `503`; thread Booking bị giữ, tải dồn lên Pitch đang hồi phục | Tích hợp Resilience4j: cửa sổ 10s, ≥ 5 lời gọi, ≥ 50% lỗi hạ tầng → `OPEN` 15s → `HALF_OPEN` 2 lời gọi thử → `CLOSED`. `404` không tính là lỗi | `resilience4j.circuitbreaker.instances.pitchService.*` | `TC-INT-CB-01` (`CLOSED → OPEN → HALF_OPEN → CLOSED`, khi OPEN không gọi Provider), `TC-INT-CB-02` |

### 3.1. Vì sao retry không được bật cho read-timeout (phối hợp KB4)

Read timeout nghĩa là Pitch **đã nhận** request và đang xử lý chậm. Nếu retry:
- Khách chờ `3s + 0,2s + 3s ≈ 6,2s` thay vì 3s.
- Pitch đang quá tải phải xử lý thêm 1 request giống hệt → chậm hơn nữa (khuếch đại tải).

Connection refused / connect timeout thì khác: request **chưa tới** Pitch, gọi lại instance khác là an toàn. Bảng thời gian chờ tối đa nằm ở `docs/api/api-contract.md` mục 4.

### 3.2. Retry và Circuit Breaker phối hợp thế nào

Retry nằm **bên trong** phương thức có `@CircuitBreaker`. Một lần khách đặt sân (kể cả lần thử lại bên trong) chỉ tính là **1 lời gọi** với Circuit Breaker. Vì vậy 5 lần đặt sân lỗi = 10 lần gọi Pitch rồi mạch mới mở (`TC-INT-CB-01` kiểm đúng con số 10).

---

## 4. SEQUENCE DIAGRAM

### 4.1. Luồng thành công (KB1 + KB5 + KB7)

```mermaid
sequenceDiagram
    autonumber
    actor C as Client (Postman)
    participant F as Booking: CorrelationIdFilter
    participant S as Booking: Security + Controller
    participant B as Booking: BookingService
    participant G as Booking: PitchGateway<br/>(Circuit Breaker + Retry)
    participant I as Feign + CorrelationIdFeignInterceptor
    participant P as Pitch: CorrelationIdFilter → PitchService
    participant DB as mysql-booking

    C->>F: POST /api/v1/bookings<br/>X-Correlation-ID: trace-demo-001<br/>Idempotency-Key: kb5-001
    F->>F: MDC.put(correlationId)
    F->>S: chuyển tiếp
    S->>B: createBooking(userId, body, key)
    B->>DB: findByIdempotencyKey(kb5-001)
    DB-->>B: chưa có
    B->>G: getPitchById(1)
    G->>I: GET /api/v1/pitches/1
    I->>P: + header X-Correlation-ID: trace-demo-001
    P-->>I: 200 {pricePerHour: 300000, status: hoat_dong}
    I-->>G: PitchResponseDTO
    G-->>B: PitchResponseDTO
    B->>B: kiểm tra giá > 0, status hoat_dong, tính tiền
    B->>DB: kiểm tra trùng lịch, INSERT (idempotency_key = kb5-001)
    B-->>S: BookingResult(created)
    S-->>F: 201 Created
    F->>F: log "POST /api/v1/bookings -> status=201 duration=..ms", MDC.clear()
    F-->>C: 201 + X-Correlation-ID: trace-demo-001

    Note over C,DB: Gửi lặp cùng Idempotency-Key
    C->>F: POST /api/v1/bookings (y hệt)
    F->>S: chuyển tiếp
    S->>B: createBooking(...)
    B->>DB: findByIdempotencyKey(kb5-001)
    DB-->>B: đơn cũ (cùng user, sân, giờ)
    B-->>S: BookingResult(replayed) — KHÔNG gọi Pitch
    S-->>C: 200 OK + X-Idempotency-Replayed: true (cùng id)
```

### 4.2. Luồng lỗi (KB2, KB3, KB4, Circuit Breaker)

```mermaid
sequenceDiagram
    autonumber
    actor C as Client
    participant B as Booking (Filter + Service)
    participant G as PitchGateway
    participant P1 as Pitch instance 1
    participant P2 as Pitch instance 2

    rect rgb(240,240,255)
    Note over C,P2: Lỗi nghiệp vụ (KB2) — không retry
    C->>B: POST pitchId=9999
    B->>G: getPitchById(9999)
    G->>P1: GET /api/v1/pitches/9999
    P1-->>G: 404
    G-->>B: ResourceNotFoundException
    B-->>C: 404 (DB không ghi gì)
    end

    rect rgb(240,255,240)
    Note over C,P2: Instance 1 vừa tắt (KB3) — retry 1 lần
    C->>B: POST pitchId=1
    B->>G: getPitchById(1)
    G-xP1: Connection refused
    G->>G: nghỉ 200ms
    G->>P2: GET /api/v1/pitches/1 (LoadBalancer chọn instance khác)
    P2-->>G: 200
    B-->>C: 201 Created
    end

    rect rgb(255,245,230)
    Note over C,P2: Provider chậm 5s (KB4) — không retry
    C->>B: POST pitchId=1
    B->>G: getPitchById(1)
    G->>P1: GET /api/v1/pitches/1
    Note right of G: chờ đủ read-timeout 3000ms
    G-->>B: RetryableException (Read timed out)
    B-->>C: 503 sau ~3s (DB không ghi gì)
    end

    rect rgb(255,235,235)
    Note over C,P2: Lỗi liên tục → Circuit Breaker OPEN
    C->>B: POST (lần thứ 6 trong 10s)
    B->>G: getPitchById(1)
    G-->>B: CallNotPermittedException (không gọi Pitch)
    B-->>C: 503 ngay lập tức
    end
```

---

## 5. MINH CHỨNG CÁC KỊCH BẢN

> **Nguồn minh chứng ở bản này:** log và kết quả của `mvn test` (chạy 2026-12-09). Các dòng log dưới đây trích nguyên văn.
> **Chưa có:** ảnh Postman và log `docker compose logs` trên hệ thống 8 container. Phần này chạy ở **Pha 3 (tích hợp)** sau khi merge các nhánh; lệnh thu thập ghi ngay dưới mỗi kịch bản, ảnh lưu vào `docs/th9-10/evidence/` theo mã TC.

### 5.1. KB1 — Đặt sân thành công

| Hạng mục | Kết quả |
|---|---|
| Request | `POST /api/v1/bookings` `{pitchId: 1, startTime: 2027-08-01T18:00:00, endTime: 2027-08-01T19:30:00}` + `X-Correlation-ID: trace-demo-001` |
| HTTP Status | `201 Created` |
| Response | `totalPrice = 450000.00` (1,5 giờ × 300.000), `status = cho_duyet`, header `X-Correlation-ID: trace-demo-001` |
| Test | `PitchProviderWireMockTest.correlationIdDuocGuiSangPitch`, `IntegrationErrorHandlingTest.it01_datSanHopLe` |

Log Consumer (gọi HTTP thật tới WireMock):
```text
2026-12-09 12:27:55.409 [main] INFO  [cid=trace-demo-001] c.p.booking.service.BookingService - Pitch Service trả về sân 1: giá 300000.00 /giờ, trạng thái hoat_dong
2026-12-09 12:27:55.416 [main] INFO  [cid=trace-demo-001] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=201 duration=13ms
```

Pha 3 (Docker): chạy Postman thư mục `3. KB1`, sau đó
```powershell
docker compose exec mysql-booking mysql -uroot -p123456 pitchos_booking_db -e "SELECT id,user_id,pitch_id,start_time,end_time,total_price,status,idempotency_key FROM bookings ORDER BY id DESC LIMIT 3;"
```

### 5.2. KB2 — Lỗi nghiệp vụ từ Provider

| Trường hợp | Request | HTTP | Số lần gọi Pitch | Bản ghi mới trong DB | Test |
|---|---|:-:|:-:|:-:|---|
| Sân không tồn tại | `pitchId = 9999` | `404` | 1 (không retry) | 0 | `TC-INT-404` (WireMock), IT02, `TC-INT-RETRY-02` |
| Sân bảo trì | `pitchId = 4` (`bao_tri`) | `400` | 1 | 0 | IT03c |
| Giá không hợp lệ | Pitch trả `pricePerHour = 0` | `502` | 1 | 0 | `TC-INT-502` (WireMock), IT03a, IT03b |

Log Consumer:
```text
2026-12-09 12:27:55.395 [main] ERROR [cid=05eb5c0b-7137-4aed-bdd6-d3eafb0da707] c.p.b.e.GlobalExceptionHandler - Dữ liệu nhận từ Pitch Service không hợp lệ: Dữ liệu đơn giá từ Pitch Service không hợp lệ
2026-12-09 12:27:55.396 [main] INFO  [cid=05eb5c0b-7137-4aed-bdd6-d3eafb0da707] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=502 duration=15ms
2026-12-09 12:27:52.596 [main] INFO  [cid=a5ca10eb-f30b-4fd4-a402-44afba8a3fcf] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=404 duration=5ms
```

Mọi test KB2 đều kiểm `bookingRepository.count() == 0` sau request lỗi.

### 5.3. KB5 — Request lặp & Idempotency-Key

| TC | Mô tả | Kết quả |
|---|---|---|
| `TC-INT-IDEM-01` | Gửi 2 lần cùng `Idempotency-Key: idem-kb5-001`, cùng body | Lần 1 `201`; lần 2 `200` + `X-Idempotency-Replayed: true`, **cùng `id`**; DB **1** bản ghi; Pitch chỉ bị gọi **1** lần |
| `TC-INT-IDEM-02` | Cùng khóa, khác `pitchId` | `409` `"Idempotency-Key đã được sử dụng cho yêu cầu khác"`; DB vẫn 1 bản ghi |
| `TC-INT-IDEM-03` | Khách khác dùng lại khóa của người khác | `409`, body không chứa đơn của người kia |
| `TC-NEG-IDEM-04` | Khóa dài 101 ký tự | `400`, không gọi Pitch, DB 0 bản ghi |
| `TC-INT-IDEM-05` | **8 request đồng thời** cùng khóa | 1 lần tạo + 7 lần trả lại, cùng 1 `id`, DB **1** bản ghi |
| `TC-BIZ-IDEM-06` | Không gửi khóa, gửi lặp | Lần 2 bị chặn trùng lịch `400` (hành vi KT2 vẫn giữ) |
| `BookingServiceIdempotencyTest` | Nhiều instance Booking: UNIQUE của MySQL ném `DataIntegrityViolationException` | Đọc lại đơn đã thắng → trả lại (`replayed`); khác người → `409`. Không bao giờ `500` |

Log Consumer (8 luồng đồng thời, `TC-INT-IDEM-05`):
```text
2026-12-09 12:27:52.026 [pool-5-thread-8] INFO  [cid=none] c.p.booking.service.BookingService - Request lặp với Idempotency-Key đã dùng → trả lại đơn 1 (không tạo mới)
2026-12-09 12:27:52.028 [pool-5-thread-5] INFO  [cid=none] c.p.booking.service.BookingService - Request lặp với Idempotency-Key đã dùng → trả lại đơn 1 (không tạo mới)
... (tổng 7 dòng, thread 1, 2, 3, 5, 6, 7, 8)
```
*(`cid=none` vì test này gọi thẳng `BookingService` từ thread pool, không đi qua HTTP filter.)*

Log Consumer (gửi lặp qua HTTP, `TC-INT-IDEM-01`):
```text
2026-12-09 12:27:52.575 [main] INFO  [cid=9c2849cf-0913-4c32-babc-f5a386ea14e4] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=201 duration=12ms
2026-12-09 12:27:52.582 [main] INFO  [cid=c11a60de-3748-4716-b370-90ba56af68bc] c.p.booking.service.BookingService - Request lặp với Idempotency-Key đã dùng → trả lại đơn 6 (không tạo mới)
2026-12-09 12:27:52.583 [main] INFO  [cid=c11a60de-3748-4716-b370-90ba56af68bc] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=200 duration=5ms
```

Pha 3 (Docker): chạy Postman thư mục `5. KB5`, sau đó
```powershell
docker compose exec mysql-booking mysql -uroot -p123456 pitchos_booking_db -e "SELECT idempotency_key, COUNT(*) AS so_don FROM bookings WHERE idempotency_key IS NOT NULL GROUP BY idempotency_key;"
```
Kỳ vọng: mỗi khóa `so_don = 1`.

### 5.4. KB7 — Truy vết X-Correlation-ID Booking → Pitch

| Bước | Bằng chứng |
|---|---|
| Client gửi `X-Correlation-ID: trace-demo-001` | `TC-INT-CID` |
| Booking ghi log với `[cid=trace-demo-001]` | Log ở mục 5.1 |
| Feign gửi đúng header sang Pitch | WireMock xác nhận: `verify(1, getRequestedFor("/api/v1/pitches/1").withHeader("X-Correlation-ID", equalTo("trace-demo-001")))` → PASS |
| Response trả lại đúng ID | `header().string("X-Correlation-ID", "trace-demo-001")` → PASS |
| Không gửi → tự sinh UUID | `TC-OBS-CID-02` |
| Gửi giá trị lạ (`abc def<script>`) → thay bằng UUID | `TC-OBS-CID-03` |
| Request bị `401` vẫn có cid | `TC-OBS-CID-04` (filter đứng trước Spring Security) |
| MDC được xóa sau request | `TC-OBS-CID-01` kiểm `MDC.get("correlationId") == null` |

Phía Pitch, `CorrelationIdFilter` (Linh) đọc header này và in `[cid=...]` (xem `04_SLOW_PROVIDER_LINH.md`).

Pha 3 (Docker): chạy Postman `KB7.1`. Console Postman in cid dạng `kb7-trace-<timestamp>`, rồi
```powershell
docker compose logs pitchos-booking-service | findstr kb7-trace-<timestamp>
docker compose logs pitchos-pitch-service-1 pitchos-pitch-service-2 | findstr kb7-trace-<timestamp>
```
Kỳ vọng: cả 2 lệnh đều ra dòng log chứa cùng một cid.

### 5.5. KB4 (phối hợp Linh) — Provider chậm

`TC-INT-DELAY`: WireMock trễ 5000ms > `read-timeout` 3000ms.
```text
2026-12-09 12:27:58.441 [main] WARN  [cid=17518091-9f49-4a33-b0f7-92d0e664c499] c.p.b.e.GlobalExceptionHandler - Không gọi được Pitch Service (status Feign = -1): Read timed out executing GET http://pitchos-pitch-service/api/v1/pitches/1
2026-12-09 12:27:58.442 [main] INFO  [cid=17518091-9f49-4a33-b0f7-92d0e664c499] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=503 duration=3017ms
```
- `503` sau **3017ms**: cắt đúng timeout, không chờ đủ 5s.
- WireMock nhận đúng **1** request: read-timeout không bị retry.
- DB 0 bản ghi.

### 5.6. Retry & Circuit Breaker

Retry khi instance không kết nối được (`TC-INT-RETRY-01`):
```text
2026-12-09 12:27:52.228 [main] WARN  [cid=9797fad8-b9a3-40a7-b9a4-5d8045c5b7e2] c.p.booking.client.PitchGateway - Lần gọi 1/2 GET /api/v1/pitches/1 không kết nối được (Connection refused: connect), thử lại sau 10ms
2026-12-09 12:27:52.266 [main] INFO  [cid=9797fad8-b9a3-40a7-b9a4-5d8045c5b7e2] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=201 duration=142ms
```
*(Test dùng nghỉ 10ms để chạy nhanh; cấu hình thật là 200ms.)*

Mạch mở sau 5 lần lỗi (`TC-INT-CB-01`): 5 request `503` sau khi đã thử lại, request thứ 6 bị chặn ngay trong **5ms**, không gọi Pitch:
```text
2026-12-09 12:27:52.430 [main] WARN  [cid=90269932-...] c.p.b.e.GlobalExceptionHandler - Không gọi được Pitch Service (status Feign = -1): Connection refused: connect
2026-12-09 12:27:52.431 [main] INFO  [cid=90269932-...] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=503 duration=31ms
2026-12-09 12:27:52.437 [main] WARN  [cid=14ebcd15-...] c.p.b.e.GlobalExceptionHandler - Circuit Breaker đang mở, từ chối gọi Pitch Service: CircuitBreaker 'pitchService' is OPEN and does not permit further calls
2026-12-09 12:27:52.438 [main] INFO  [cid=14ebcd15-...] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=503 duration=5ms
2026-12-09 12:27:52.476 [main] INFO  [cid=3a930ffb-...] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=201 duration=8ms   ← HALF_OPEN, lời gọi thử 1
2026-12-09 12:27:52.483 [main] INFO  [cid=32a7b3f7-...] c.p.b.config.CorrelationIdFilter - POST /api/v1/bookings -> status=201 duration=7ms   ← lời gọi thử 2 → CLOSED
```
Trên Docker, trạng thái mạch xem được qua `GET /actuator/metrics/resilience4j.circuitbreaker.state`.

---

## 6. POSTMAN COLLECTION (`postman/collection.json`)

| Thư mục | Số request | Nội dung |
|---|:-:|---|
| 1. Auth & RBAC (API + Negative) | 8 | Đăng ký, đăng nhập 3 vai trò, sai mật khẩu `401`, thiếu token `401`, sai vai trò `403`, đăng ký thiếu trường `400` |
| 2. Pitch & Multi-instance | 8 | Danh sách sân, hợp đồng `GET /pitches/1` trên 8082 và 8084, `404`, user tạo sân `403`, Eureka 2 instance, cân bằng tải 20 vòng |
| 3. KB1 | 6 | Đặt sân `201` + kiểm tiền + cid, đơn có trong `my-bookings`, đặt qua Service ID, chủ sân duyệt, khách tự duyệt `403`, sai giờ `400` |
| 4. KB2 | 3 | `404`, `400` sân bảo trì, `502` giá sai |
| 5. KB5 | 7 | Lần 1 `201`, lặp `200` + replayed cùng id, khác payload `409`, đếm còn 1 đơn, khóa quá dài `400`, không khóa → trùng lịch `400` |
| 6. KB7 | 5 | cid tự gửi được trả lại, tự sinh UUID, Pitch trả cid, cid lạ bị thay, `401` vẫn có cid |
| 7. KB3, KB4, KB6 + Health | 13 | liveness, readiness, metrics, `/actuator/env` bị chặn, health; dừng 1/2 instance; Provider chậm; pause; phục hồi + readiness |
| **Tổng** | **50** | Đều có `pm.test`. Phân loại: API ≥ 5, Business ≥ 5, Integration ≥ 5, Negative ≥ 3, Failure ≥ 2, Recovery ≥ 1 |

Thư mục 1–6 chạy liền một lượt bằng Collection Runner khi hệ thống bình thường. Riêng `KB2.3` cần sửa giá sân 3 về `0` trước. Các request KB3/KB4/KB6 trong thư mục 7 cần thao tác Docker, ghi trong Description của từng request.

---

## 7. DỮ LIỆU GỬI NHÓM

### 7.1. Cho Hoàng — Test Case 14 trường (phần Booking / Integration)

Các trường `Actual Result`, `HTTP Status`, `Execution Status`, `Evidence` dưới đây lấy từ `mvn test` ngày 2026-12-09. Bản Postman trên Docker bổ sung ở Pha 3.

| ID | Name | Type | Objective | Preconditions | Input Data | Steps | Expected | Actual | HTTP | Status | Evidence | Analysis | Improvement |
|---|---|---|---|---|---|---|---|---|:-:|:-:|---|---|---|
| TC-INT-IDEM-01 | Gửi lặp cùng Idempotency-Key | Integration | Không sinh đơn trùng | Token `user`, sân 1 hoạt động | Body sân 1, 18:00–19:30; `Idempotency-Key: idem-kb5-001` | Gửi 2 lần | Lần 1 `201`, lần 2 `200` + `X-Idempotency-Replayed: true`, cùng id, DB 1 dòng | Đúng kỳ vọng; Pitch gọi 1 lần | 201 / 200 | PASS | Log mục 5.3 | Tra khóa trước khi gọi Provider | Header + cột UNIQUE (mới) |
| TC-INT-IDEM-02 | Cùng khóa, khác nội dung | Integration | Không "nuốt" yêu cầu mới | Đã có đơn với khóa | Cùng khóa, `pitchId = 2` | Gửi lần 2 | `409` | `409` + thông báo | 409 | PASS | `CommunicationIntegrationTest` | So sánh user + sân + giờ | `ConflictException` (mới) |
| TC-INT-IDEM-05 | 8 request đồng thời | Integration | Chống race condition | Sân 1 hoạt động | 8 luồng, cùng khóa | Bắn đồng thời | 1 tạo + 7 trả lại, 1 dòng DB | Đúng kỳ vọng | — | PASS | Log mục 5.3 | Khóa theo sân + kiểm lại khóa trong vùng khóa | UNIQUE cho nhiều instance |
| TC-INT-CID | Truyền X-Correlation-ID qua Feign | Integration | Log 2 service khớp cid | WireMock đóng vai Pitch | `X-Correlation-ID: trace-demo-001` | Đặt sân | Pitch nhận đúng header, response trả lại | Đúng kỳ vọng | 201 | PASS | Log mục 5.1, WireMock verify | Feign gọi cùng thread nên MDC còn | Filter + interceptor (mới) |
| TC-INT-DELAY | Provider chậm 5s | Failure | Cắt timeout sạch | WireMock trễ 5000ms | Body sân 1 | Đặt sân | `503` trong ~3s, DB 0 dòng, không retry | `503` sau 3017ms, 1 request tới Pitch | 503 | PASS | Log mục 5.5 | read-timeout 3000ms | Không retry read-timeout |
| TC-INT-RETRY-01 | Instance tắt, retry sang instance khác | Integration | Chịu lỗi 1 instance | Lần 1 Connection refused, lần 2 OK | Body sân 1 | Đặt sân | `201`, gọi Pitch 2 lần | Đúng kỳ vọng | 201 | PASS | Log mục 5.6 | Lỗi trước khi Pitch nhận request → an toàn | Retry có kiểm soát (mới) |
| TC-INT-RETRY-02 | 404 không retry | Negative | Không retry lỗi nghiệp vụ | Pitch trả 404 | `pitchId = 9999` | Đặt sân | `404`, gọi 1 lần | Đúng kỳ vọng | 404 | PASS | `TC-INT-404` WireMock verify 1 | Gọi lại vẫn 404 | — |
| TC-INT-CB-01 | Circuit Breaker chuyển trạng thái | Failure / Recovery | Fail-fast khi Pitch sập kéo dài | Pitch luôn refused | 5 request lỗi, 1 request khi OPEN, 2 request khi HALF_OPEN | Gửi lần lượt | `503`×5 → OPEN, `503` không gọi Pitch → HALF_OPEN → `201`×2 → CLOSED | Đúng kỳ vọng | 503 / 201 | PASS | Log mục 5.6 | 10 lần gọi Pitch rồi dừng hẳn | Resilience4j (mới) |
| TC-OBS-01 | Liveness / Readiness / Metrics | Monitoring | Probe tách biệt, không cần token | App chạy | — | GET 3 endpoint | `200` + `UP`, metric có `name` | Đúng kỳ vọng | 200 | PASS | `CommunicationIntegrationTest` | Readiness có `db` | Tách probe (mới) |
| TC-OBS-02 | Không lộ `/actuator/env` | Negative | Bảo mật cấu hình | Token `user` | — | GET `/actuator/env` | `404` | `404` | 404 | PASS | `CommunicationIntegrationTest` | Chỉ expose `health,info,metrics` | — |

### 7.2. Cho Hùng — TRƯỚC vs SAU (đưa vào `06_IMPROVEMENT_HUNG.md`)

| Cải tiến | TRƯỚC (KT2, nhánh `main`) | SAU (nhánh `nhat-ngu`) | Bằng chứng |
|---|---|---|---|
| **Idempotency-Key** | Gửi lặp `POST /api/v1/bookings`: lần 2 nhận `400 "Khung giờ này đã có người đặt"`, khách tưởng đặt thất bại dù đơn đã tạo. Nhiều instance thì có thể sinh 2 đơn | Lần 2 nhận `200` + đúng đơn cũ, DB 1 dòng; 8 request đồng thời vẫn 1 dòng | `TC-INT-IDEM-01`, `05`; `TC-BIZ-IDEM-06` giữ hành vi cũ khi không có khóa |
| **Correlation ID + thời gian xử lý** | Log Booking không có cid, không có thời gian xử lý; không nối được với log Pitch | Mỗi dòng có `[cid=...]`, mỗi request có `duration=...ms`, cid đi xuyên sang Pitch | `TC-INT-CID`, log mục 5.1 |
| **Liveness / Readiness / Metrics** | Chỉ `/actuator/health`; `/actuator/health/readiness` trả lỗi → healthcheck Docker của Booking (đã chuyển sang readiness) luôn fail | `liveness` / `readiness` (`db`) / `metrics` hoạt động | `TC-OBS-01` |
| **Retry có kiểm soát** | 1 instance Pitch vừa tắt mà Eureka chưa xóa → khách nhận `503` | Thử lại 1 lần sang instance kia → `201` | `TC-INT-RETRY-01` |
| **Circuit Breaker** | Pitch sập: mọi request đều chờ rồi mới `503` | Sau 5 lỗi trong 10s: `503` ngay (5ms), không gọi Pitch; tự thử lại sau 15s | `TC-INT-CB-01` |

Diff code: so sánh nhánh `nhat-ngu` với `main` trên GitHub (`git diff main..nhat-ngu -- pitchos-booking-service`).

---

## 8. HẠN CHẾ & VIỆC CÒN LẠI

1. **Khóa theo sân** (`synchronized`) chỉ có tác dụng trong 1 instance Booking. Với Idempotency-Key đã có UNIQUE của MySQL làm lớp chặn thứ 2. Còn chặn **trùng khung giờ** khi chạy nhiều instance Booking vẫn cần khóa ở tầng CSDL (ví dụ `SELECT ... FOR UPDATE`); hiện PitchOS chạy 1 instance Booking nên chưa làm.
2. **Idempotency-Key không có thời hạn**: khóa lưu vĩnh viễn trong `bookings`. Hệ thống lớn thường cho khóa hết hạn sau 24h; với PitchOS khóa gắn với đơn nên giữ lại cũng là dấu vết đối soát.
3. **Minh chứng Docker/Postman** (ảnh, `docker compose logs`, truy vấn DB thật) thu ở Pha 3 sau khi merge, theo các lệnh ghi ở mục 5.
4. Khi chạy Docker trên máy đã có dịch vụ khác chiếm cổng `8081`, đặt `AUTH_SERVICE_PORT=18081` trong `.env` và đổi biến `authUrl` của Postman tương ứng (container Auth bên trong vẫn dùng 8081).
