# 🧭 KẾ HOẠCH NHÓM & PHÂN CÔNG NHIỆM VỤ BÀI THỰC HÀNH 9–10
## HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM HƯỚNG DỊCH VỤ (SOA / MICROSERVICES 2026)
### ĐỀ TÀI: HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN — PITCHOS

> 📌 **Căn cứ thực hiện:**
> 1. Tài liệu bài thực hành chính thức: **Bài thực hành 9–10: Kiểm thử, giám sát dịch vụ và quản lý giao tiếp giữa các dịch vụ** (gộp TH9: Kiểm thử & giám sát dịch vụ + TH10: Quản lý giao tiếp giữa các dịch vụ).
> 2. **Nguyên tắc bắt buộc:** Thực hiện **trực tiếp trên hệ thống PitchOS sẵn có** (kế thừa từ Bài 6–8 / KT2), **KHÔNG tạo mới dự án**. Toàn bộ tài liệu TH9–10 đặt riêng trong `docs/th9-10/` và các file `*_TH9_10_*.md` để **không ghi đè hồ sơ KT2**.
> 3. **Thời gian thực hiện:** **02 tuần (14 ngày)** làm bài tập nhóm tại nhà.

---

## MỤC LỤC
1. [I. Mục Tiêu & Yêu Cầu Cốt Lõi Của Bài Thực Hành 9–10](#i-mục-tiêu--yêu-cầu-cốt-lõi-của-bài-thực-hành-910)
2. [II. Đối Chiếu Hiện Trạng PitchOS Sau KT2 vs. Yêu Cầu Mới TH9–10](#ii-đối-chiếu-hiện-trạng-pitchos-sau-kt2-vs-yêu-cầu-mới-th910)
3. [III. Quy Ước Kỹ Thuật Dùng Chung Toàn Nhóm (Chốt Ngày 1–2)](#iii-quy-ước-kỹ-thuật-dùng-chung-toàn-nhóm-chốt-ngày-12)
4. [IV. Bảng Phân Công 4 Thành Viên (6 Nhiệm Vụ & 7 Kịch Bản)](#iv-bảng-phân-công-4-thành-viên-6-nhiệm-vụ--7-kịch-bản)
5. [V. Chuẩn Kiểm Thử, Mẫu Test Case 14 Trường & Báo Cáo Thực Thi](#v-chuẩn-kiểm-thử-mẫu-test-case-14-trường--báo-cáo-thực-thi)
6. [VI. Cấu Trúc Thư Mục Nộp Bài TH9–10](#vi-cấu-trúc-thư-mục-nộp-bài-th910)
7. [VII. Lịch Trình 2 Tuần (14 Ngày) & Quy Trình Git](#vii-lịch-trình-2-tuần-14-ngày--quy-trình-git)
8. [VIII. Các Bẫy Kỹ Thuật Tuyệt Đối Tránh (Cảnh Báo Từ Đề Bài)](#viii-các-bẫy-kỹ-thuật-tuyệt-đối-tránh-cảnh-báo-từ-đề-bài)

---

## I. MỤC TIÊU & YÊU CẦU CỐT LÕI CỦA BÀI THỰC HÀNH 9–10

Sau khi hoàn thành Bài thực hành 9–10, hệ thống **PitchOS** phải chứng minh được **4 năng lực vận hành**:
1. **Có thể kiểm thử được** ở cấp API, nghiệp vụ, tích hợp, dữ liệu sai/âm (Negative), lỗi phụ thuộc (Failure) và phục hồi (Recovery).
2. **Có thể quan sát được** qua Health Check (`liveness` / `readiness` phân tách), metrics cơ bản, structured log, thời gian xử lý request và **Correlation ID xuyên dịch vụ**.
3. **Có thể quản lý giao tiếp** giữa Consumer (`pitchos-booking-service`) và Provider (`pitchos-pitch-service`) khi gặp timeout, Provider chậm, lỗi nghiệp vụ, dịch vụ không khả dụng và **request lặp (duplicate request)**.
4. **Có thể vận hành trong tình huống lỗi** mà không làm hỏng tính toàn vẹn dữ liệu trong `pitchos_booking_db` / `pitchos_pitch_db` / `pitchos_user_db`.

### 5 Mục tiêu học tập (MT1–MT5)
| Mã | Mục tiêu | Biểu hiện trên PitchOS |
|---|---|---|
| **MT1** | Kiểm thử dịch vụ (API, nghiệp vụ, tích hợp, lỗi) | JUnit 5/Mockito/MockMvc/WireMock trên đủ 3 service + Postman Collection ≥ 21 test cases |
| **MT2** | Giám sát dịch vụ (Health Check, log, chỉ số cơ bản) | `/actuator/health/liveness`, `/actuator/health/readiness`, `/actuator/metrics`, log thời gian xử lý & `X-Correlation-ID` |
| **MT3** | Quản lý giao tiếp đồng bộ Consumer–Provider | API Contract, Timeout (`2s`/`3s`), Error Mapping (`400`/`404`/`502`/`503`), Retry có kiểm soát cho `GET`, Idempotency cho `POST`, phân tích Fallback & Circuit Breaker |
| **MT4** | Kiểm soát tính toàn vẹn nghiệp vụ | Không tạo đơn trùng khi gửi lặp `POST /api/v1/bookings`; không sinh bản ghi rác khi Pitch lỗi/chậm/sập hoặc MySQL gián đoạn |
| **MT5** | Đánh giá khả năng vận hành & cải tiến | Phân tích log ≥ 2 kịch bản lỗi, thực hiện ≥ 1 (nhóm làm 3) cải tiến thật và chứng minh bằng kết quả **TRƯỚC vs SAU cải tiến** |

---

## II. ĐỐI CHIẾU HIỆN TRẠNG PITCHOS SAU KT2 VS. YÊU CẦU MỚI TH9–10

| Thành phần | Đã có từ KT2 | Còn thiếu / Phải làm MỚI ở TH9–10 | Phụ trách |
|---|---|---|---|
| **Automated Tests** | Booking: 17 tests; Pitch: 10 tests; **Auth: 0 tests** | Viết bộ Unit/API/Negative tests cho `pitchos-auth-service`; bổ sung Integration/WireMock tests cho Delay/Timeout, Idempotency, Correlation ID | Hoàng, Linh, Nhật |
| **Postman Collection** | Đã có `postman/collection.json` (KT2) | Mở rộng đạt chuẩn tối thiểu **≥ 21 test cases** (≥5 API, ≥5 Business, ≥5 Integration, ≥3 Negative, ≥2 Failure, ≥1 Recovery) phủ đủ **7 kịch bản** | Nhật (chủ trì) |
| **Spring Boot Actuator** | Mới mở `health,info` (`show-details=never`) | Bật `probes.enabled=true`, tách **`liveness`** (`livenessState`) vs **`readiness`** (`readinessState,db`), mở thêm **`metrics`** có kiểm soát | Hoàng, Linh, Nhật, Hùng |
| **Correlation ID & Performance Log** | Chưa có | Thêm `CorrelationIdFilter` (SLF4J MDC) ở Auth, Pitch, Booking + OpenFeign `RequestInterceptor` truyền `X-Correlation-ID` Booking → Pitch + ghi thời gian xử lý (ms) | Hoàng, Linh, Nhật |
| **Provider phản hồi chậm (KB4)** | Booking đã có `read-timeout=3000ms` | Bổ sung cơ chế **mô phỏng trễ chỉ bật ở môi trường test** trên `pitchos-pitch-service` (trễ 5s) để chứng minh Booking cắt timeout sạch | Linh + Nhật |
| **Request lặp / Idempotency (KB5)** | Mới chặn trùng khung giờ, chưa có cơ chế `Idempotency-Key` | Thêm cột `idempotency_key` (UNIQUE) trong `pitchos_booking_db.bookings` + xử lý header `Idempotency-Key` ở `POST /api/v1/bookings` | Hùng + Nhật |
| **Retry / Fallback / Circuit Breaker** | Chưa phân tích & cấu hình | Retry có kiểm soát cho `GET /api/v1/pitches/{id}` (an toàn/idempotent); phân tích lý do không retry `POST` mù quáng & không fallback giá giả; tùy chọn Resilience4j Circuit Breaker | Nhật |
| **Failure, Recovery & Trước/Sau Cải tiến** | Mới test dừng Pitch & persistence KT2 | Thực hiện **≥ 2 kịch bản không khả dụng** (dừng 2 Pitch & dừng MySQL) kèm bằng chứng DB trước/sau + đo Performance ≥ 20 requests + báo cáo **TRƯỚC vs SAU cải tiến** | Hùng |

---

## III. QUY ƯỚC KỸ THUẬT DÙNG CHUNG TOÀN NHÓM (CHỐT NGÀY 1–2)

> ⚠️ **Cả 4 thành viên PHẢI dùng thống nhất 5 quy ước dưới đây để ghép code không lệch tên header, tên cột DB hay định dạng log.**

### 1. Chuẩn Correlation ID (`X-Correlation-ID`) & Định dạng Log
- **Tên HTTP Header:** `X-Correlation-ID`
- **Quy tắc xử lý tại Filter (`CorrelationIdFilter`):**
  1. Đọc header `X-Correlation-ID` từ request đến. Nếu rỗng/null → tự sinh `UUID.randomUUID().toString()`.
  2. Gắn vào SLF4J MDC với key: `correlationId` (`MDC.put("correlationId", cid)`).
  3. Gắn ngược lại vào HTTP Response header: `response.setHeader("X-Correlation-ID", cid)`.
  4. Đo thời gian xử lý request (`durationMs = System.currentTimeMillis() - start`) và ghi 1 dòng log chuẩn (kèm `method`, `uri`, `status`, `durationMs`).
  5. Bắt buộc gọi `MDC.clear()` trong khối `finally` để tránh rò rỉ giữa các thread trong Thread Pool.
- **Chuẩn pattern log trong `application.properties` của cả 3 service (Auth, Pitch, Booking):**
  ```properties
  logging.pattern.console=%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [cid=%X{correlationId:-none}] %logger{36} - %msg%n
  ```
- **Quy tắc bảo mật log:** TUYỆT ĐỐI KHÔNG in `password`, `Authorization` / `Bearer token`, `jwt.secret`, hoặc số điện thoại/email nhạy cảm đầy đủ ra log.

### 2. Chuẩn Spring Boot Actuator (Liveness ≠ Readiness)
Áp dụng thống nhất trên `pitchos-auth-service`, `pitchos-pitch-service`, `pitchos-booking-service`:
```properties
# Chỉ mở các endpoint giám sát cần thiết; TUYỆT ĐỐI không mở env, beans, heapdump, shutdown
management.endpoints.web.exposure.include=health,info,metrics
management.endpoint.health.show-details=never

# Bật Liveness & Readiness Probes phân tách rõ mục đích
management.endpoint.health.probes.enabled=true
management.health.livenessstate.enabled=true
management.health.readinessstate.enabled=true

# Liveness: chỉ phản ánh tiến trình JVM còn sống (không phụ thuộc DB ngoài)
management.endpoint.health.group.liveness.include=livenessState
# Readiness: chỉ sẵn sàng nhận request khi cả app readiness VÀ kết nối MySQL (db) đều UP
management.endpoint.health.group.readiness.include=readinessState,db
```
*(Tại `SecurityConfig` của mỗi service, nhớ `permitAll()` cho `/actuator/health`, `/actuator/health/**`, `/actuator/info`, `/actuator/metrics`, `/actuator/metrics/**`.)*

### 3. Chuẩn Idempotency cho `POST /api/v1/bookings`
- **Tên HTTP Header:** `Idempotency-Key` (tùy chọn cho client cũ, **khuyến nghị/bắt buộc trong kịch bản test lặp KB5**).
- **Tên cột DB trong `pitchos_booking_db.bookings` (Hùng tạo, Nhật map Entity):**
  ```sql
  idempotency_key VARCHAR(100) NULL,
  UNIQUE KEY uq_booking_idempotency_key (idempotency_key)
  ```
- **Hành vi thống nhất:**
  - Nếu gửi `POST /api/v1/bookings` với `Idempotency-Key: <key>` lần 1 → kiểm tra sân, tạo đơn bình thường, lưu `idempotency_key = <key>` và trả `201 Created`.
  - Nếu gửi lặp lần 2 với **cùng `Idempotency-Key` và cùng `userId`** → không gọi lại tạo mới, trả về đúng đơn đã tạo trước đó (status `200 OK` hoặc `201 Created` kèm header `X-Idempotency-Replayed: true`), số dòng trong DB **không tăng**.
  - Nếu gửi trùng `Idempotency-Key` nhưng khác `userId` hoặc khác thông tin đặt sân (`pitchId`/`startTime`/`endTime`) → trả `409 Conflict` (hoặc `400 Bad Request`) báo khóa đã dùng cho yêu cầu khác.

### 4. Chuẩn Mô phỏng Provider chậm (Chỉ dùng trong môi trường Test — Kịch bản 4)
- Biến môi trường trong `pitchos-pitch-service` & `docker-compose.yml`:
  ```properties
  pitchos.test.delay.enabled=${PITCH_TEST_DELAY_ENABLED:false}
  pitchos.test.delay.ms=${PITCH_TEST_DELAY_MS:0}
  ```
- **Mặc định luôn `false` / `0`**. Chỉ bật tạm thời khi thực hiện Kịch bản 4 (ví dụ `PITCH_TEST_DELAY_ENABLED=true`, `PITCH_TEST_DELAY_MS=5000` > `read-timeout=3000` của Booking) và tắt lại ngay sau khi đo xong.

### 5. Quy ước đặt mã Test Case
| Nhóm kiểm thử | Tiền tố mã | Số lượng tối thiểu theo đề |
|---|---|:---:|
| API Testing | `TC-API-01` … | **≥ 5** |
| Business Testing | `TC-BIZ-01` … | **≥ 5** |
| Integration Testing | `TC-INT-01` … | **≥ 5** |
| Negative Testing | `TC-NEG-01` … | **≥ 3** |
| Failure Testing | `TC-FAIL-01` … | **≥ 2** |
| Recovery Testing | `TC-REC-01` … | **≥ 1** |
| Monitoring / Tracing | `TC-OBS-01` … | Khuyến nghị ≥ 3 (Health, Metrics, Correlation ID) |

---

## IV. BẢNG PHÂN CÔNG 4 THÀNH VIÊN (6 NHIỆM VỤ & 7 KỊCH BẢN)

### 1. Phân định vùng sở hữu mã nguồn (Giữ nguyên từ KT2 — Không xung đột Git)
```text
c:\Users\viduc\Downloads\PTPM\
├── pitchos-service-registry/    ──► HOÀNG
├── pitchos-auth-service/        ──► HOÀNG
├── pitchos-pitch-service/       ──► LINH
├── docker-compose.yml           ──► LINH
├── .env.example                 ──► LINH
├── pitchos-booking-service/     ──► NHẬT
├── postman/collection.json      ──► NHẬT (chủ trì tổng hợp)
├── docs/api/api-contract.md     ──► NHẬT
├── pitchos-database/            ──► HÙNG
├── scripts/                     ──► HÙNG
└── docs/th9-10/                 ──► Mỗi người viết file báo cáo phần mình (không sửa chéo)
```

### 2. Ma trận phân công theo 6 Nhiệm vụ bắt buộc (Mục 8.1)

| Nhiệm vụ TH9–10 | Chủ trì | Phối hợp | Sản phẩm bàn giao chính |
|---|:---:|:---:|---|
| **NV1 — Kế hoạch kiểm thử hệ thống** (10 hạng mục) | **Hoàng** | Linh, Nhật, Hùng | `docs/th9-10/01_TEST_PLAN_HOANG.md` (Bảng dịch vụ, Sơ đồ workflow, Test Plan, Danh sách Test Cases 14 trường) |
| **NV2 — Xây dựng & thực hiện bộ kiểm thử** | **Nhật** (Postman + Integration) & **Hoàng** (Auth test + Report) | **Linh** (Pitch test) | Automated tests trên cả 3 service + `postman/collection.json` (≥21 TC) + `docs/th9-10/02_TEST_EXECUTION_REPORT_HOANG.md` |
| **NV3 — Giám sát các dịch vụ** (Health, Log, Time, Correlation ID) | **Hùng** (Vận hành, Performance, Log lỗi) | Hoàng, Linh, Nhật (Cấu hình Actuator & Filter trên từng service) | Cấu hình Actuator chuẩn trên 3 service + `scripts/` nâng cấp + `docs/th9-10/03_MONITORING_HUNG.md` |
| **NV4 — Quản lý giao tiếp dịch vụ** (8 nội dung) | **Nhật** | Linh (Provider delay & contract), Hùng (DB `idempotency_key`) | Code Correlation ID/Idempotency/Retry + `docs/api/api-contract.md` + `docs/th9-10/04_COMMUNICATION_NHAT.md` |
| **NV5 — Failure Testing & Recovery Testing** (≥ 2 lỗi phụ thuộc) | **Hùng** | Linh, Nhật | `docs/th9-10/05_FAILURE_RECOVERY_HUNG.md` (Báo cáo lỗi & phục hồi + bằng chứng DB trước/sau lỗi) |
| **NV6 — Đánh giá & Cải tiến** (≥ 1 cải tiến thật, đo TRƯỚC vs SAU) | **Hùng** (Tổng hợp & đo đạc) | Hoàng, Linh, Nhật (Cung cấp diff code & kết quả trước/sau phần mình) | `docs/th9-10/06_IMPROVEMENT_HUNG.md` (3 cải tiến thật của nhóm: Idempotency, Correlation ID + Timing, Liveness/Readiness + Metrics) |

### 3. Ma trận phân công 7 Kịch bản bắt buộc (Mục 8.2)

| Kịch bản | Mô tả trên hệ thống PitchOS | Chủ trì | Phối hợp |
|---|---|:---:|:---:|
| **Kịch bản 1** | Luồng đặt sân thành công (`POST /api/v1/bookings` → `GET /api/v1/pitches/1`): kiểm response `201`, tổng tiền, bản ghi DB và log 2 service | **Nhật** | Hùng (kiểm DB) |
| **Kịch bản 2** | Lỗi nghiệp vụ từ Provider: sân không tồn tại (`404`), sân `bao_tri` (`400`), giá không hợp lệ (`502`); chứng minh DB Booking sạch | **Nhật** | Linh (dữ liệu Pitch) |
| **Kịch bản 3** | Provider không khả dụng: dừng cả 2 instance Pitch → gọi đặt sân → `503`, không treo, không sinh bản ghi rác trong DB | **Hùng** | Nhật |
| **Kịch bản 4** | Provider phản hồi chậm: bật delay test-only `5000ms` trên Pitch vs `read-timeout=3000ms` trên Booking → đo thời gian phản hồi, phân tích timeout & ảnh hưởng Retry | **Linh** | Nhật |
| **Kịch bản 5** | Request lặp (Duplicate Request): gửi lặp `POST /api/v1/bookings` với cùng `Idempotency-Key` (và đối chiếu khi không có key) → kiểm tra response & DB không sinh đơn trùng | **Nhật** | Hùng (kiểm DB & UNIQUE index) |
| **Kịch bản 6** | Khả năng phục hồi: dừng Pitch (và dừng MySQL) → lỗi → khởi động lại → check `/actuator/health/readiness` = `UP` → gửi đặt sân thật thành công & kiểm DB | **Hùng** | Linh |
| **Kịch bản 7** | Theo dõi luồng giao tiếp qua `X-Correlation-ID`: Booking tạo/nhận ID → Feign chuyển sang Pitch → đối chiếu log 2 container trùng khớp `cid=...` | **Nhật** | Linh (log Pitch), Hùng (trích log đa container) |

### 4. Chi tiết file nhiệm vụ riêng từng thành viên
- 👤 **Hoàng (Nhóm trưởng):** Xem [NHIEM_VU_TH9_10_HOANG.md](file:///c:/Users/viduc/Downloads/PTPM/NHIEM_VU_TH9_10_HOANG.md)
- 👤 **Linh:** Xem [NHIEM_VU_TH9_10_LINH.md](file:///c:/Users/viduc/Downloads/PTPM/NHIEM_VU_TH9_10_LINH.md)
- 👤 **Nhật:** Xem [NHIEM_VU_TH9_10_NHAT.md](file:///c:/Users/viduc/Downloads/PTPM/NHIEM_VU_TH9_10_NHAT.md)
- 👤 **Hùng:** Xem [NHIEM_VU_TH9_10_HUNG.md](file:///c:/Users/viduc/Downloads/PTPM/NHIEM_VU_TH9_10_HUNG.md)

---

## V. CHUẨN KIỂM THỬ, MẪU TEST CASE 14 TRƯỜNG & BÁO CÁO THỰC THI

### 1. Mẫu đặc tả Test Case chuẩn 14 trường (Mục 8.3 — Bắt buộc)
Mọi Test Case trong tài liệu của nhóm phải ghi đủ 14 trường sau:
1. `Test Case ID` (ví dụ: `TC-INT-01`)
2. `Test Case Name`
3. `Test Type` (`API` / `Business` / `Integration` / `Negative` / `Failure` / `Recovery` / `Monitoring`)
4. `Objective`
5. `Preconditions`
6. `Input Data`
7. `Steps`
8. `Expected Result`
9. `Actual Result`
10. `HTTP Status`
11. `Execution Status` (`PASS` / `FAIL`)
12. `Evidence` (ảnh chụp Postman, trích xuất log kèm `cid`, kết quả `SELECT` DB)
13. `Analysis` (phân tích kết quả, nguyên nhân nếu lỗi)
14. `Improvement` (đề xuất / cải tiến đã áp dụng nếu có)

### 2. Mẫu bảng Test Execution Report (Mục 8.3 — Bắt buộc)
| Test Case ID | Expected | Actual | Status | Evidence |
|---|---|---|:---:|---|
| `TC-INT-01` | `201 Created`, lưu 1 bản ghi `cho_duyet` trong `bookings`, có `X-Correlation-ID` ở cả 2 service | Đúng như kỳ vọng | PASS | Ảnh Postman + log `cid=...` + query DB |

---

## VI. CẤU TRÚC THƯ MỤC NỘP BÀI TH9–10

Giữ nguyên `docs/kt2/` cho KT2; toàn bộ báo cáo TH9–10 tổ chức gọn trong `docs/th9-10/`:
```text
docs/th9-10/
├── 01_TEST_PLAN_HOANG.md              # NV1: Bảng dịch vụ, workflow, Test Plan, danh sách Test Cases 14 trường
├── 02_TEST_EXECUTION_REPORT_HOANG.md  # NV2: Bảng tổng hợp kết quả chạy bộ kiểm thử (5 cột) + tỷ lệ PASS/FAIL
├── 03_MONITORING_HUNG.md              # NV3: Liveness vs Readiness, Metrics, Performance 20 req, Correlation ID, phân tích log ≥ 2 lỗi
├── 04_COMMUNICATION_NHAT.md           # NV4: Bảng phân tích 8 vấn đề giao tiếp, Sequence Diagram, minh chứng KB1/2/5/7
├── 04_SLOW_PROVIDER_LINH.md           # KB4: Minh chứng Provider chậm (delay test-only), phân bổ 2 instance & log Provider KB7
├── 05_FAILURE_RECOVERY_HUNG.md        # NV5: Báo cáo Failure & Recovery Testing (≥ 2 lỗi phụ thuộc + DB trước/sau) — KB3 & KB6
├── 06_IMPROVEMENT_HUNG.md             # NV6: Đánh giá vận hành & so sánh TRƯỚC vs SAU cho 3 cải tiến thật của nhóm
└── evidence/                          # Ảnh chụp Postman, Actuator, log container, truy vấn DB (đặt tên theo mã TC)
```

---

## VII. LỊCH TRÌNH 2 TUẦN (14 NGÀY) & QUY TRÌNH GIT

| Giai đoạn | Thời gian | Nội dung công việc | Đầu ra kiểm soát |
|---|---|---|---|
| **Pha 1: Chốt chuẩn & Baseline** | **Ngày 1–2** | Họp chốt 5 quy ước mục III; chụp bằng chứng **TRƯỚC cải tiến** (KT2: chưa có Correlation ID, chưa có Idempotency-Key, chưa tách liveness/readiness); Hoàng chốt khung Test Plan & mã TC | Ảnh/log baseline (Hùng), khung `01_TEST_PLAN_HOANG.md` |
| **Pha 2: Phát triển song song (4 nhánh Git)** | **Ngày 3–7** | • `th9-hoang`: Unit/API tests Auth + Actuator + CorrelationId Auth & Registry<br>• `th9-linh`: CorrelationId + Actuator + Test-only delay + Pitch tests + Compose<br>• `th9-nhat`: CorrelationId + Feign Interceptor + Idempotency + Controlled Retry + WireMock tests<br>• `th9-hung`: Cột `idempotency_key` trong `booking-init.sql` + nâng cấp `scripts/` health/metrics/performance | 4 nhánh build xanh `mvn test` 100%, không xung đột file |
| **Pha 3: Tích hợp & Chạy 7 Kịch bản** | **Ngày 8–11** | Merge về nhánh tích hợp; chạy toàn hệ thống Docker Compose (8 container); chạy đủ bộ Postman **21+ TC** và **7 kịch bản bắt buộc**; thu toàn bộ bằng chứng **SAU cải tiến** (ảnh, log, DB trước/sau) | Toàn bộ ảnh/log lưu vào `docs/th9-10/evidence/` |
| **Pha 4: Hoàn thiện báo cáo & Kiểm chéo** | **Ngày 12–14** | Hoàn thiện đủ các file báo cáo trong `docs/th9-10/`; rà soát đối chiếu mẫu 14 trường Test Case, bảng 5 cột Execution Report, kiểm tra không để sót delay test-only đang bật, gộp về `main` | Bộ báo cáo + mã nguồn hoàn chỉnh sẵn sàng nộp & bảo vệ |

---

## VIII. CÁC BẪY KỸ THUẬT TUYỆT ĐỐI TRÁNH (CẢNH BÁO TỪ ĐỀ BÀI)

1. ❌ **Mở toàn bộ Spring Boot Actuator (`include=*`)** → Lộ `/actuator/env` (chứa mật khẩu DB, `JWT_SECRET`). Chỉ mở `health,info,metrics` với `show-details=never`.
2. ❌ **Cấu hình `liveness` và `readiness` giống hệt nhau một cách máy móc** → Phải chứng minh khi dừng `mysql-pitch`, `liveness` vẫn `UP` (JVM còn sống) nhưng `readiness` chuyển `DOWN` (mất DB không sẵn sàng phục vụ).
3. ❌ **Ghi dữ liệu nhạy cảm ra log** → Tuyệt đối không in mật khẩu, token JWT đầy đủ hay số điện thoại ra log console.
4. ❌ **Retry mù quáng lệnh ghi `POST /api/v1/bookings`** → Dễ gây đặt trùng sân hoặc khuếch đại tải khi Provider đang chậm; chỉ Retry có kiểm soát với lệnh đọc `GET /api/v1/pitches/{id}` và dùng `Idempotency-Key` cho `POST`.
5. ❌ **Dùng Fallback trả giá sân giả/mặc định cho API đặt sân** → Gây sai lệch tính tiền và cho đặt nhầm sân `bao_tri`; bắt buộc từ chối có kiểm soát (`503`) và giải trình rõ lý do.
6. ❌ **Để lộ hoặc quên tắt cơ chế mô phỏng độ trễ (Kịch bản 4)** → Cơ chế delay chỉ phục vụ kiểm thử, mặc định trong cấu hình chuẩn & `docker-compose.yml` bắt buộc phải là `false` / `0`.
7. ❌ **Phân tích lỗi mà không kiểm chứng DB** → Mọi kịch bản lỗi (KB2, KB3, KB4, KB5, KB6) bắt buộc kèm truy vấn chứng minh bảng `bookings` không sinh bản ghi lỗi/trùng.
