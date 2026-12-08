# 🚀 BẢNG NHIỆM VỤ CÁ NHÂN: NHẬT — BÀI THỰC HÀNH 9–10
## HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM HƯỚNG DỊCH VỤ (SOA / MICROSERVICES 2026)
### ĐỀ TÀI: HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN — PITCHOS

> **HỌ VÀ TÊN:** NHẬT  
> **VAI TRÒ:** Kỹ sư Consumer (`pitchos-booking-service`), Quản lý Giao tiếp Liên dịch vụ & Bộ Kiểm thử Tích hợp  
> **VÙNG MÃ NGUỒN SỞ HỮU:** `pitchos-booking-service/`, `postman/collection.json`, `docs/api/api-contract.md`, `docs/th9-10/04_COMMUNICATION_NHAT.md`  
> **NHÁNH GIT LÀM VIỆC:** `th9-nhat`  
> **THỜI HẠN THỰC HIỆN:** 02 tuần (Theo [KE_HOACH_TH9_10.md](file:///c:/Users/viduc/Downloads/PTPM/KE_HOACH_TH9_10.md))

---

## 🎯 1. TRỌNG TÂM NHIỆM VỤ CỦA NHẬT TRONG TH9–10

1. **Chủ trì Nhiệm vụ 4 (Quản lý giao tiếp giữa các dịch vụ — đủ 8 nội dung):**
   - Hợp đồng API (`docs/api/api-contract.md`), Timeout, Error Handling, **Retry có kiểm soát**, phân tích **Fallback**, **Idempotency (`Idempotency-Key`)**, **Correlation ID (`X-Correlation-ID`) xuyên Booking → Pitch**, và phân tích/tích hợp **Circuit Breaker**.
2. **Chủ trì thực hiện các kịch bản cốt lõi của Consumer:** **Kịch bản 1** (Luồng đặt sân thành công), **Kịch bản 2** (Lỗi nghiệp vụ Provider 404/400/502), **Kịch bản 5** (Request lặp / Idempotency), **Kịch bản 7** (Correlation ID Booking → Pitch) và phối hợp **Kịch bản 4** (Timeout khi Pitch chậm).
3. **Chủ trì Bộ Kiểm thử Tích hợp & Postman (Nhiệm vụ 2):** Mở rộng Automated Tests (`pitchos-booking-service/src/test`) và nâng cấp `postman/collection.json` đạt **≥ 21 Test Cases** phủ đủ 7 kịch bản bắt buộc.

---

## 💻 2. ĐẦU VIỆC MÃ NGUỒN CHI TIẾT (`pitchos-booking-service`)

### A. Giám sát & Correlation ID xuyên dịch vụ (Nhiệm vụ 3 & Kịch bản 7)
- [ ] **1. Cập nhật `pitchos-booking-service/src/main/resources/application.properties`:**
  ```properties
  # Actuator: tách Liveness (JVM) vs Readiness (kết nối mysql-booking) + bật Metrics
  management.endpoints.web.exposure.include=health,info,metrics
  management.endpoint.health.show-details=never
  management.endpoint.health.probes.enabled=true
  management.health.livenessstate.enabled=true
  management.health.readinessstate.enabled=true
  management.endpoint.health.group.liveness.include=livenessState
  management.endpoint.health.group.readiness.include=readinessState,db

  # Giữ nguyên Timeout OpenFeign (chứng minh ở Kịch bản 4)
  spring.cloud.openfeign.client.config.pitchos-pitch-service.connect-timeout=2000
  spring.cloud.openfeign.client.config.pitchos-pitch-service.read-timeout=3000

  # Chuẩn log có Correlation ID
  logging.pattern.console=%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [cid=%X{correlationId:-none}] %logger{36} - %msg%n
  ```
- [ ] **2. Cập nhật `com.pitchos.booking.security.SecurityConfig`:**
  - Mở `permitAll()` cho `/actuator/health`, `/actuator/health/**`, `/actuator/info`, `/actuator/metrics`, `/actuator/metrics/**`.
- [ ] **3. Tạo `com.pitchos.booking.config.CorrelationIdFilter` (`OncePerRequestFilter`):**
  - Đọc `X-Correlation-ID` từ request (hoặc sinh UUID mới nếu không có).
  - Gắn `MDC.put("correlationId", cid)` và trả lại header `X-Correlation-ID` cho client.
  - Ghi log thời gian xử lý request (`method`, `uri`, `status`, `durationMs`).
  - Gọi `MDC.clear()` trong `finally`.
- [ ] **4. Tạo OpenFeign `RequestInterceptor` (`com.pitchos.booking.client.CorrelationIdFeignInterceptor`):**
  - Đọc `MDC.get("correlationId")` và đính kèm `template.header("X-Correlation-ID", cid)` cho mọi lời gọi Feign sang `pitchos-pitch-service`.
  - *(Kiểm chứng: khi gọi `POST /api/v1/bookings`, cả log của Booking và log của Pitch đều in ra đúng cùng 1 mã `[cid=...]`!)*

### B. Triển khai Idempotency chống Request lặp cho `POST /api/v1/bookings` (Kịch bản 5)
> Phối hợp đồng bộ tên cột `idempotency_key` với Hùng (`pitchos-database/booking-init.sql`).

- [ ] **1. Cập nhật Entity `com.pitchos.booking.entity.Booking`:**
  - Bổ sung trường:
    ```java
    @Column(name = "idempotency_key", length = 100, unique = true)
    private String idempotencyKey;
    ```
- [ ] **2. Cập nhật `com.pitchos.booking.repository.BookingRepository`:**
  - Thêm phương thức `Optional<Booking> findByIdempotencyKey(String idempotencyKey);`.
- [ ] **3. Cập nhật `BookingController` & `BookingService`:**
  - Nhận thêm header tùy chọn `@RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey` trên `POST /api/v1/bookings`.
  - Logic xử lý khi `idempotencyKey` không rỗng:
    1. Tra cứu `findByIdempotencyKey(idempotencyKey)` trước khi gọi Pitch Service.
    2. Nếu **đã tồn tại**:
       - Kiểm tra cùng `userId`, cùng `pitchId`, `startTime`, `endTime`: nếu khớp → **trả lại đúng `BookingResponse` cũ** kèm header `X-Idempotency-Replayed: true` (HTTP `200 OK`), **không tạo thêm bản ghi trong DB**, không gọi lặp sang Pitch Service.
       - Nếu trùng key nhưng khác `userId` hoặc khác thông tin đơn → trả `409 Conflict` (hoặc `400 Bad Request`) báo `Idempotency-Key đã được sử dụng cho yêu cầu khác`.
    3. Nếu **chưa tồn tại**: thực hiện luồng đặt sân bình thường và lưu kèm `idempotencyKey` xuống DB (`201 Created`).
  - Bắt `DataIntegrityViolationException` (nếu 2 request đồng thời cùng key đua nhau ghi xuống DB) → truy vấn lại bản ghi vừa lưu hoặc trả lỗi sạch, tuyệt đối không trả `500` trần.

### C. Retry có kiểm soát, phân tích Fallback & (Mở rộng) Circuit Breaker (Nhiệm vụ 4)
- [ ] **1. Triển khai Retry có kiểm soát cho lệnh đọc an toàn `GET /api/v1/pitches/{id}`:**
  - Ở tầng `com.pitchos.booking.client.PitchGateway` (hoặc cấu hình `feign.Retryer` / `resilience4j-retry` chỉ gắn vào lời gọi đọc sân `getPitchById`):
    - Chỉ retry khi lỗi kết nối tạm thời (`IOException` / `RetryableException` lúc 1 instance Pitch vừa tắt để chuyển sang instance thứ 2), **tối đa 2 lần**, khoảng nghỉ ngắn (ví dụ 200ms).
    - **KHÔNG retry** với các lỗi nghiệp vụ `400`, `404`, `502` (vì thử lại chắc chắn vẫn sai).
    - Lưu ý khi Provider chậm (KB4): tính toán tổng thời gian chờ không vượt quá ngưỡng chịu đựng của client; phân tích rõ rủi ro retry khi timeout trong báo cáo.
- [ ] **2. Phân tích Fallback (không cài bừa bãi):**
  - Giải trình rõ bằng nghiệp vụ PitchOS: API `POST /api/v1/bookings` **KHÔNG dùng Fallback trả giá sân mặc định hoặc cache cũ** vì nếu sân vừa đổi giá hoặc vừa chuyển sang `bao_tri` sẽ gây sai tiền và đặt nhầm sân hỏng → giữ nguyên chiến lược fail-fast `503 Service Unavailable`.
- [ ] **3. (Khuyến khích mở rộng) Circuit Breaker với Resilience4j:**
  - Nếu có thời gian, tích hợp `resilience4j-spring-boot3` (`@CircuitBreaker(name = "pitchService")`) trên `PitchGateway.getPitchById()` (ví dụ mở mạch sau 5 lỗi liên tiếp trong 10s, chờ 15s thử lại) và chứng minh chuyển trạng thái `CLOSED → OPEN → HALF_OPEN`. Nếu không cài đặt, bắt buộc phân tích rõ khi nào PitchOS cần Circuit Breaker trong báo cáo.

### D. Mở rộng Automated Tests & Postman Collection (Nhiệm vụ 2)
- [ ] **1. Mở rộng `pitchos-booking-service/src/test` (giữ xanh 17 test cũ + thêm mới):**
  - `TC-INT-DELAY`: Giả lập Pitch phản hồi chậm vượt `read-timeout` → chứng minh trả `503`, DB không có bản ghi mới.
  - `TC-INT-IDEM-01`: Gửi `POST /api/v1/bookings` 2 lần với cùng `Idempotency-Key` → lần 1 `201`, lần 2 `200` + `X-Idempotency-Replayed: true`, trả đúng cùng `bookingId`, DB chỉ có **1 bản ghi**.
  - `TC-INT-IDEM-02`: Gửi trùng `Idempotency-Key` nhưng khác `pitchId` → trả `409` / `400`.
  - `TC-INT-CID`: Gửi request kèm `X-Correlation-ID: trace-demo-001` → xác minh response trả lại đúng header và Feign gửi đúng header này sang `PitchClient` (dùng WireMock hoặc Mock server/interceptor test).
  - `TC-INT-RETRY`: Giả lập lỗi kết nối ở lần gọi 1 và thành công ở lần gọi 2 cho `getPitchById` → đặt sân vẫn thành công; giả lập `404` → không retry.
- [ ] **2. Nâng cấp `postman/collection.json`:**
  - Tổ chức gọn theo thư mục tương ứng **7 kịch bản bắt buộc** + đủ tối thiểu **≥ 21 requests có Postman Test Scripts (`pm.test`)**:
    - Folder 1: Auth & RBAC (API + Negative: 201, 200, 400, 401, 403)
    - Folder 2: Pitch & Multi-instance (API + Business + Negative)
    - Folder 3: KB1 — Đặt sân thành công & Duyệt đơn (Integration + Business)
    - Folder 4: KB2 — Lỗi nghiệp vụ từ Provider (404 sân không tồn tại, 400 sân `bao_tri`, 502 giá không hợp lệ)
    - Folder 5: KB5 — Request lặp & Idempotency-Key (gửi 2 lần cùng key, khác payload, không có key trùng lịch)
    - Folder 6: KB7 — Truy vết `X-Correlation-ID` (tự truyền header & kiểm response header)
    - Folder 7: KB3, KB4, KB6 — Failure / Slow Timeout / Recovery & Health Probes (`liveness`, `readiness`, `metrics`)
- [ ] Chạy kiểm tra xanh 100%:
  ```powershell
  cd pitchos-booking-service; mvn test
  ```

---

## 📝 3. ĐẦU VIỆC TÀI LIỆU & BÁO CÁO

- [ ] **Cập nhật `docs/api/api-contract.md`:**
  - Bổ sung quy ước header `X-Correlation-ID`, `Idempotency-Key`, `X-Idempotency-Replayed`.
  - Bổ sung bảng phân loại API nào **CẦN** và **KHÔNG CẦN** Idempotency Key (ví dụ: `POST /api/v1/bookings` CẦN; `GET /api/v1/pitches/{id}`, `PATCH /api/v1/bookings/{id}/status`, `POST /api/v1/auth/login` giải thích rõ bản chất).
- [ ] **Viết `docs/th9-10/04_COMMUNICATION_NHAT.md` (Nhiệm vụ 4 + Minh chứng KB1, KB2, KB5, KB7):**
  - **Bảng phân tích 8 vấn đề giao tiếp** (API Contract, Timeout, Error Handling, Retry, Fallback, Idempotency, Correlation ID, Circuit Breaker): nêu rõ *Rủi ro trên PitchOS → Quyết định chọn/không chọn → Cấu hình/Code → Bằng chứng kiểm thử*.
  - **Sequence Diagram** (Mermaid) thể hiện đầy đủ luồng `Client → Booking (Filter + Idempotency + Feign Interceptor + Retry/Timeout) → Pitch (Filter + Delay/DB)` cho cả luồng thành công và luồng lỗi.
  - Minh chứng đầy đủ cho **KB1, KB2, KB5, KB7** (request, response, HTTP status, trích đoạn log Consumer kèm `[cid=...]`).
- [ ] **Gửi dữ liệu đầu vào cho nhóm:**
  - Gửi danh sách Test Cases phần Booking/Integration (chuẩn 14 trường) cho **Hoàng** đưa vào `01_TEST_PLAN_HOANG.md` và `02_TEST_EXECUTION_REPORT_HOANG.md`.
  - Gửi diff code + kết quả trước/sau khi có `Idempotency-Key` và `X-Correlation-ID` cho **Hùng** tổng hợp trong `06_IMPROVEMENT_HUNG.md`.

---

## ✅ 4. CHECKLIST NGHIỆM THU TRƯỚC KHI MERGE
- [ ] `mvn test` tại `pitchos-booking-service` đạt PASS 100% (17 test cũ + ≥ 5 test mới).
- [ ] `POST /api/v1/bookings` gửi lặp 2 lần cùng `Idempotency-Key` chỉ tạo đúng **1 bản ghi** trong `pitchos_booking_db.bookings`.
- [ ] Log của Booking và Pitch khớp nhau tuyệt đối theo `[cid=...]` trên cùng 1 request đặt sân (KB7).
- [ ] `postman/collection.json` chạy trơn tru, có assertion script cho đủ ≥ 21 test cases và 7 kịch bản.
- [ ] Hoàn thành `docs/th9-10/04_COMMUNICATION_NHAT.md` và cập nhật `docs/api/api-contract.md`.
