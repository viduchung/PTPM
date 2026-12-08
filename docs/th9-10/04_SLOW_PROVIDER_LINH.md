# 🐢 BÁO CÁO PROVIDER PHẢN HỒI CHẬM, GIÁM SÁT & CORRELATION ID (LINH)
## BÀI THỰC HÀNH 9–10 — HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN (PITCHOS)

> **Người phụ trách:** LINH (Kỹ sư Provider `pitchos-pitch-service` & Điều phối Container `docker-compose.yml`)  
> **Nhánh Git thực hiện:** `th9-linh`  
> **Phạm vi đáp ứng:** Kịch bản **KB4** (Provider phản hồi chậm), Nhiệm vụ **NV2** (mở rộng Automated Tests Pitch), Nhiệm vụ **NV3** (Actuator & Correlation ID phía Provider), và Kịch bản **KB7** (truy vết `X-Correlation-ID` qua 2 instance `pitch-instance-1` / `pitch-instance-2`).

---

## 1. TỔNG QUAN NÂNG CẤP MÃ NGUỒN PHÍA PROVIDER & CONTAINER

| Thành phần | File thay đổi / bổ sung | Mục đích trong TH9–10 |
|---|---|---|
| **Actuator & Log Pattern** | [application.properties](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/main/resources/application.properties) | Mở `health,info,metrics` (`show-details=never`); tách `liveness` (`livenessState`) vs `readiness` (`readinessState,db`); cấu hình log `[cid=%X{correlationId:-none}]`; khai báo biến delay test-only mặc định `false`/`0` |
| **SecurityConfig** | [SecurityConfig.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/main/java/com/pitchos/pitch/security/SecurityConfig.java) | Mở `permitAll()` cụ thể cho `/actuator/health`, `/actuator/health/**`, `/actuator/info`, `/actuator/metrics`, `/actuator/metrics/**` thay vì mở rộng `/actuator/**` |
| **GlobalExceptionHandler** | [GlobalExceptionHandler.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/main/java/com/pitchos/pitch/exception/GlobalExceptionHandler.java) | Bắt `NoResourceFoundException` trả về chuẩn `404 Not Found` (thay vì rơi vào `500`), đảm bảo gọi `/actuator/env` kể cả khi có JWT hợp lệ vẫn trả `404` |
| **CorrelationIdFilter** | [CorrelationIdFilter.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/main/java/com/pitchos/pitch/config/CorrelationIdFilter.java) | Đọc/sinh `X-Correlation-ID`, gắn SLF4J MDC (`correlationId`), gắn lại header vào response, log `[instance={}] {} {} -> status={} duration={}ms`, và gọi `MDC.clear()` trong `finally` |
| **Test-only Delay** | [PitchService.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/main/java/com/pitchos/pitch/service/PitchService.java) | Trong `getPitchById(Long id)` (`GET /api/v1/pitches/{id}`), chỉ thực hiện `Thread.sleep(testDelayMs)` kèm log `WARN [TEST-ONLY DELAY]` khi `pitchos.test.delay.enabled=true` và `testDelayMs > 0` |
| **Docker Compose & Env** | [docker-compose.yml](file:///d:/LinhHoang/PTPM_Main/PTPM/docker-compose.yml), [.env.example](file:///d:/LinhHoang/PTPM_Main/PTPM/.env.example) | Thêm `PITCH_TEST_DELAY_ENABLED=false` và `PITCH_TEST_DELAY_MS=0` cho `pitchos-pitch-service-1` & `-2`; chuyển healthcheck 4 service nghiệp vụ sang `/actuator/health/readiness` |
| **Automated Tests** | [PitchControllerTest.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/test/java/com/pitchos/pitch/PitchControllerTest.java), [PitchDelayTest.java](file:///d:/LinhHoang/PTPM_Main/PTPM/pitchos-pitch-service/src/test/java/com/pitchos/pitch/PitchDelayTest.java) | Giữ xanh 10 test KT2 và bổ sung 7 test mới (tổng **17/17 PASS**) |

---

## 2. KẾT QUẢ CHẠY AUTOMATED TESTS (`mvn test`) — THỰC TẾ TRÊN NHÁNH `th9-linh`

Lệnh kiểm chứng:
```powershell
cd pitchos-pitch-service
mvn test
```

Kết quả thực tế (chạy ngày 2026-12-08):
```text
[INFO] Tests run: 16, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 11.57 s -- in com.pitchos.pitch.PitchControllerTest
[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 4.161 s -- in com.pitchos.pitch.PitchDelayTest
[INFO]
[INFO] Results:
[INFO]
[INFO] Tests run: 17, Failures: 0, Errors: 0, Skipped: 0
[INFO]
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
```

Trích xuất log thực tế trong quá trình chạy `mvn test` chứng minh `[cid=...]`, `[instance=...]`, `duration=...ms` và `[TEST-ONLY DELAY]`:
```text
2026-12-08 23:47:47.001 [main] INFO  [cid=34d65746-7dab-4b50-b85d-adc0ab7640cd] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /actuator/health/liveness -> status=200 duration=5ms
2026-12-08 23:47:47.005 [main] INFO  [cid=21284b98-9552-4321-a17e-38b5be663118] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /actuator/health/readiness -> status=200 duration=3ms
2026-12-08 23:47:47.036 [main] INFO  [cid=b307c9be-c582-41ef-ad28-8918e93e6def] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /actuator/metrics/http.server.requests -> status=200 duration=30ms
2026-12-08 23:47:47.043 [main] INFO  [cid=be8e73c0-ed33-44db-9e77-c9964fb6449e] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /actuator/env -> status=401 duration=6ms
2026-12-08 23:47:47.056 [main] INFO  [cid=065ebb73-397d-4b7f-81f9-aea39702d93e] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /actuator/env -> status=404 duration=11ms
...
2026-12-08 23:47:50.877 [main] INFO  [cid=cid-delay-test-01] c.p.pitch.controller.PitchController - [pitch-test] GET /api/v1/pitches/1 - Tra c?u chi ti?t sn bng
2026-12-08 23:47:50.878 [main] INFO  [cid=cid-delay-test-01] c.pitchos.pitch.service.PitchService - [pitch-test] Tra c?u chi ti?t sn bng ID: 1
2026-12-08 23:47:50.878 [main] WARN  [cid=cid-delay-test-01] c.pitchos.pitch.service.PitchService - [TEST-ONLY DELAY] Simulating slow provider on instance=pitch-test delay=350ms for pitchId=1
2026-12-08 23:47:51.236 [main] INFO  [cid=cid-delay-test-01] c.p.pitch.config.CorrelationIdFilter - [instance=pitch-test] GET /api/v1/pitches/1 -> status=200 duration=363ms
```

---

## 3. KỊCH BẢN 4 — MÔ PHỎNG PROVIDER PHẢN HỒI CHẬM (PHỐI HỢP NHẬT Ở PHA 3)

### 3.1. Thiết kế an toàn (chỉ bật trong môi trường kiểm thử)
- Trong `pitchos-pitch-service/src/main/resources/application.properties` và `docker-compose.yml`, mặc định **luôn tắt**:
  - `PITCH_TEST_DELAY_ENABLED=false`
  - `PITCH_TEST_DELAY_MS=0`
- Khi chạy thực nghiệm Kịch bản 4 trên Docker Compose (Pha 3), tạm thời truyền biến môi trường `PITCH_TEST_DELAY_ENABLED=true` và `PITCH_TEST_DELAY_MS=5000` (5 giây > `read-timeout=3000` ms đã cấu hình trên `pitchos-booking-service` trong `pitchos-booking-service/src/main/resources/application.properties`):

```powershell
# 1. Bật tạm thời delay 5000ms chỉ để kiểm thử Kịch bản 4
$env:PITCH_TEST_DELAY_ENABLED="true"
$env:PITCH_TEST_DELAY_MS="5000"
docker compose up -d --force-recreate pitchos-pitch-service-1 pitchos-pitch-service-2

# 2. Chờ readiness UP
.\scripts\check-health.bat --no-pause

# 3. Gửi request đặt sân từ Postman / curl kèm X-Correlation-ID: kb4-slow-01
# (Phối hợp Nhật chạy POST /api/v1/bookings)

# 4. Đối chiếu log 2 phía Booking vs Pitch
docker compose logs pitchos-booking-service | Select-String "kb4-slow-01"
docker compose logs pitchos-pitch-service-1 pitchos-pitch-service-2 | Select-String "kb4-slow-01"

# 5. Kiểm chứng bảng pitchos_booking_db.bookings không sinh bản ghi rác
.\scripts\check-db-integrity.bat KB4_SAU_TIMEOUT --no-pause

# 6. BẮT BUỘC tắt lại delay sau khi đo xong
$env:PITCH_TEST_DELAY_ENABLED="false"
$env:PITCH_TEST_DELAY_MS="0"
docker compose up -d --force-recreate pitchos-pitch-service-1 pitchos-pitch-service-2
```

### 3.2. Phân tích kỹ thuật về Timeout & Tác động của Retry khi Provider chậm
1. **Cắt timeout sạch phía Consumer:** `pitchos-booking-service` cấu hình `connect-timeout=2000ms` và `read-timeout=3000ms` cho service ID `pitchos-pitch-service`. Khi Pitch cố tình ngủ `5000ms`, sau khoảng `~3000ms` kết nối OpenFeign bị ngắt với `SocketTimeoutException` / `RetryableException` và `GlobalExceptionHandler` trả `503 Service Unavailable`. Trong khi đó, bên phía Pitch vẫn hoàn tất `sleep(5000ms)` và log `duration=~5000ms` với `[TEST-ONLY DELAY]`.
2. **Bảo toàn dữ liệu DB:** Giao dịch đặt sân trên Booking bị hủy trước khi `save()` xuống `pitchos_booking_db.bookings`, không tạo bản ghi rác hay sai lệch doanh thu.
3. **Vì sao KHÔNG được Retry mù quáng khi Provider đang chậm:**
   - Nếu bật Retry `3` lần cho `POST /api/v1/bookings` hoặc không giới hạn khi Provider đang chậm `5s > 3s`, mỗi request của người dùng sẽ chờ `3 x 3000ms = 9000ms` mới báo lỗi, làm trải nghiệm đóng băng gấp 3 lần.
   - Nghiêm trọng hơn, trong lúc Consumer ngắt ở giây thứ 3 và gửi tiếp request thứ 2, thứ 3, thread trên Tomcat của Pitch vẫn đang bị giữ suốt `5s` cho các request trước → số thread bận nhân lên gấp 3 lần, gây **cạn kiệt Thread Pool và Cascading Failure** trên Provider. Do đó nhóm chỉ cho phép Retry có kiểm soát với lệnh đọc `GET /api/v1/pitches/{id}` (tối đa 1–2 lần, có backoff) và không retry khi đã xác định lỗi nghiệp vụ `4xx`.

### 3.3. Bảng ghi nhận thực nghiệm Docker Compose (Pha 3 — chạy sau khi merge nhánh `th9-nhat`)

| Đợt chạy | Cấu hình delay | Thời gian Booking (`POST /api/v1/bookings`) | HTTP Status Booking | Thời gian log Pitch (`duration=...ms`) | Số dòng mới `bookings` | Bằng chứng |
|---|---|---|:---:|---|:---:|---|
| 1. Bình thường (trước bật delay) | `false` / `0` | `[Chờ chạy Pha 3]` | `201 Created` | `[Chờ đo < 100ms]` | `1` | `evidence/KB4_1_normal.png` |
| 2. Bật delay 5000ms (Kịch bản 4) | `true` / `5000` | `[Chờ đo ~3000ms]` | `503 Service Unavailable` | `[Chờ đo ~5000ms + TEST-ONLY DELAY]` | **`0`** | `evidence/KB4_2_timeout_503.png` |
| 3. Sau khi tắt lại delay | `false` / `0` | `[Chờ đo < 100ms]` | `201 Created` | `[Chờ đo < 100ms]` | `1` | `evidence/KB4_3_restored.png` |

---

## 4. DANH MỤC TEST CASES PHẦN PITCH (CHUẨN 14 TRƯỜNG — GỬI HOÀNG TỔNG HỢP)

| Trường | `TC-API-04` | `TC-NEG-PITCH-01` | `TC-NEG-PITCH-02` | `TC-BIZ-PITCH-01` | `TC-OBS-PITCH-01` | `TC-OBS-PITCH-02` | `TC-INT-PITCH-DELAY` |
|---|---|---|---|---|---|---|---|
| **Test Case ID** | `TC-API-04` | `TC-NEG-PITCH-01` | `TC-NEG-PITCH-02` | `TC-BIZ-PITCH-01` | `TC-OBS-PITCH-01` | `TC-OBS-PITCH-02` | `TC-INT-PITCH-DELAY` |
| **Test Case Name** | Tra cứu chi tiết sân theo ID | Tạo sân với tên null và đơn giá `<= 0` | Khách hàng `user` cập nhật trạng thái sân | Cập nhật trạng thái sân sang `bao_tri` | Lan truyền và tự sinh `X-Correlation-ID` | Tách `liveness`/`readiness`, mở `metrics`, khóa `/env` | Mô phỏng delay test-only trên Pitch Service |
| **Test Type** | API | Negative | Negative | Business | Monitoring | Monitoring | Integration / Failure |
| **Objective** | Xác minh `GET /api/v1/pitches/1` trả về đúng thông tin sân | Xác minh Bean Validation chặn dữ liệu tạo sân không hợp lệ | Xác minh RBAC chỉ cho phép `chusan`/`admin` đổi trạng thái sân | Xác minh trạng thái `bao_tri` được lưu và trả đúng khi `GET` lại | Xác minh `CorrelationIdFilter` giữ đúng header `cid` hoặc tự sinh UUID | Xác minh cấu hình Actuator an toàn và phân tách probe | Xác minh mặc định không trễ; khi bật `enabled=true` thì trễ đúng cấu hình |
| **Preconditions** | Pitch Service khởi động với 4 sân mẫu | Có JWT token role `chusan` | Có JWT token role `user` | Có JWT token role `chusan`, sân `id=1` đang `hoat_dong` | Pitch Service đang chạy | Pitch Service đang chạy | 2 cấu hình: mặc định `false/0` và test `true/350` |
| **Input Data** | `GET /api/v1/pitches/1` | `POST /api/v1/pitches` (`name=null`, `pricePerHour=0`) | `PATCH /api/v1/pitches/1/status` (`status=bao_tri`) | `PATCH /api/v1/pitches/1/status` (`status=bao_tri`) | Header `X-Correlation-ID: test-cid-123` và request không header | `GET /actuator/health/liveness`, `/readiness`, `/metrics/http.server.requests`, `/actuator/env` | `GET /api/v1/pitches/1` (với `cid-delay-test-01`) |
| **Steps** | Gửi `GET /api/v1/pitches/1` qua MockMvc | Gửi `POST` kèm token `chusan` | Gửi `PATCH` kèm token `user` | 1. Gửi `PATCH` sang `bao_tri`<br>2. Gửi `GET /api/v1/pitches/1` | 1. Gửi `GET` có header `test-cid-123`<br>2. Gửi `GET` không header | Gọi lần lượt 4 endpoint Actuator (với `/env` test cả không token & có token) | 1. Gọi ở cấu hình mặc định<br>2. Gọi ở `PitchDelayTest` (`350ms`) |
| **Expected Result** | `200 OK`, `id=1`, `status=hoat_dong` | `400 Bad Request`, có lỗi `errors.name` & `errors.pricePerHour` | `403 Forbidden` | `PATCH` trả `200`, `GET` trả `status=bao_tri` | Response trả đúng `test-cid-123` hoặc UUID khác rỗng | `liveness`, `readiness`, `metrics` = `200`; `/env` = `401`/`404` | Mặc định `<1000ms`; bật delay `350ms` thì `>=300ms` |
| **Actual Result** | Đúng kỳ vọng (`PitchControllerTest`) | Đúng kỳ vọng (`PitchControllerTest`) | Đúng kỳ vọng (`PitchControllerTest`) | Đúng kỳ vọng (`PitchControllerTest`) | Đúng kỳ vọng (`PitchControllerTest`) | Đúng kỳ vọng (`PitchControllerTest`) | Mặc định `<1000ms`; bật `350ms` đo thực tế `363ms` (`PitchDelayTest`) |
| **HTTP Status** | `200` | `400` | `403` | `200` | `200` | `200` / `401` / `404` | `200` |
| **Execution Status** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** | **PASS** |
| **Evidence** | `PitchControllerTest#testGetPitchById_Success` | `PitchControllerTest#testCreatePitch_ZeroPriceAndNullName_BadRequest` | `PitchControllerTest#testUpdatePitchStatus_UserRole_Forbidden` | `PitchControllerTest#testUpdatePitchStatus_ThenGetPitch_ReflectsBaoTri` | `PitchControllerTest#testCorrelationIdHeader_EchoedAndGenerated` | `PitchControllerTest#testActuatorProbesAndSecurity` | `PitchControllerTest#testGetPitchById_DefaultNoDelay_FastResponse` & `PitchDelayTest` |
| **Analysis** | API đọc sân hoạt động ổn định để Booking gọi qua Feign | Validation chặn sớm dữ liệu sai trước khi xuống tầng Service/DB | Phân quyền RBAC ngăn khách hàng tự đổi trạng thái sân | Hỗ trợ Nhật kiểm chứng KB2 (`bao_tri` -> `400` ở Booking) | Đảm bảo truy vết xuyên dịch vụ Booking → Pitch và dọn MDC sạch | Ngăn rò rỉ thông tin nhạy cảm và hỗ trợ kiểm tra DB Readiness | Tạo công cụ tái hiện KB4 chủ động mà không ảnh hưởng mặc định |
| **Improvement** | Bổ sung log `[cid=...]` và `durationMs` | Giữ nguyên chuẩn `ErrorResponse` thống nhất | Giữ nguyên chuẩn `403` JSON | Đã có test hồi quy tự động | Đã bổ sung `CorrelationIdFilter` (Cải tiến 2) | Đã tách `liveness`/`readiness` và xử lý `404` cho `NoResourceFoundException` | Mặc định `false/0` để an toàn vận hành |

---

## 5. ĐỐI CHIẾU TRƯỚC vs SAU PHẦN LINH (GỬI HÙNG TỔNG HỢP `06_IMPROVEMENT_HUNG.md`)

| Tiêu chí trên `pitchos-pitch-service` & Compose | TRƯỚC (Baseline KT2) | SAU (TH9–10 — nhánh `th9-linh`) |
|---|---|---|
| Endpoint Actuator & Probes | Chỉ mở `health,info`; chưa tách `liveness`/`readiness`, chưa mở `metrics` | Mở `health,info,metrics` (`show-details=never`); tách `livenessState` vs `readinessState,db`; Docker healthcheck dùng `/actuator/health/readiness`; `/actuator/env` khóa an toàn (`401`/`404`) |
| Truy vết & Thời gian xử lý trong log | Không có `X-Correlation-ID` và không đo `durationMs` | `CorrelationIdFilter` gắn `[cid=...]`, response header `X-Correlation-ID`, log `[instance=...] method uri -> status=... duration=...ms`, dọn `MDC.clear()` |
| Mô phỏng Provider chậm (KB4) | Chưa có cơ chế tái hiện trễ có kiểm soát | `pitchos.test.delay.enabled`/`ms` trong `PitchService` & `docker-compose.yml` (mặc định `false`/`0`) |
| Automated Tests (`mvn test`) | `10` tests (`PitchControllerTest`) | **`17` tests (`16` `PitchControllerTest` + `1` `PitchDelayTest`) — PASS 100%** |
