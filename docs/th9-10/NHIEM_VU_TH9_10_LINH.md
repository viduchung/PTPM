# 🌸 BẢNG NHIỆM VỤ CÁ NHÂN: LINH — BÀI THỰC HÀNH 9–10
## HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM HƯỚNG DỊCH VỤ (SOA / MICROSERVICES 2026)
### ĐỀ TÀI: HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN — PITCHOS

> **HỌ VÀ TÊN:** LINH  
> **VAI TRÒ:** Kỹ sư Provider (`pitchos-pitch-service`) & Điều phối Container (`docker-compose.yml`)  
> **VÙNG MÃ NGUỒN SỞ HỮU:** `pitchos-pitch-service/`, `docker-compose.yml`, `.env.example`, `docs/th9-10/04_SLOW_PROVIDER_LINH.md`  
> **NHÁNH GIT LÀM VIỆC:** `th9-linh`  
> **THỜI HẠN THỰC HIỆN:** 02 tuần (Theo [KE_HOACH_TH9_10.md](file:///c:/Users/viduc/Downloads/PTPM/KE_HOACH_TH9_10.md))

---

## 🎯 1. TRỌNG TÂM NHIỆM VỤ CỦA LINH TRONG TH9–10

1. **Chủ trì Kịch bản 4 (Provider phản hồi chậm):** Bổ sung cơ chế mô phỏng độ trễ **chỉ dành cho môi trường kiểm thử** (mặc định tắt) trên `pitchos-pitch-service` để phối hợp với Nhật kiểm chứng timeout `3000ms` từ phía Booking.
2. **Hoàn thiện Giám sát & Correlation ID phía Provider (Nhiệm vụ 3 & Kịch bản 7):** Nhận `X-Correlation-ID` từ Booking truyền sang qua Feign, gắn vào SLF4J MDC kèm `instanceId` (`pitch-instance-1` / `pitch-instance-2`) và thời gian xử lý request (ms); tách riêng `/actuator/health/liveness` và `/actuator/health/readiness` + bật `/actuator/metrics`.
3. **Mở rộng Automated Tests phía Pitch Service (Nhiệm vụ 2):** Bổ sung Negative/Business test và test cơ chế delay + Correlation ID.
4. **Cập nhật `docker-compose.yml` & `.env.example`:** Hỗ trợ biến môi trường delay test-only (mặc định `false`) và healthcheck chuẩn theo `/actuator/health/readiness`.

---

## 💻 2. ĐẦU VIỆC MÃ NGUỒN CHI TIẾT

### A. Nâng cấp Giám sát & Correlation ID trên `pitchos-pitch-service` (Cổng 8082 / 8084)
- [ ] **1. Cập nhật `pitchos-pitch-service/src/main/resources/application.properties`:**
  ```properties
  # Actuator: tách rõ Liveness (JVM sống) vs Readiness (kết nối mysql-pitch sẵn sàng)
  management.endpoints.web.exposure.include=health,info,metrics
  management.endpoint.health.show-details=never
  management.endpoint.health.probes.enabled=true
  management.health.livenessstate.enabled=true
  management.health.readinessstate.enabled=true
  management.endpoint.health.group.liveness.include=livenessState
  management.endpoint.health.group.readiness.include=readinessState,db

  # Cấu hình mô phỏng độ trễ CHỈ DÙNG KHI TEST KỊCH BẢN 4 (Mặc định luôn tắt!)
  pitchos.test.delay.enabled=${PITCH_TEST_DELAY_ENABLED:false}
  pitchos.test.delay.ms=${PITCH_TEST_DELAY_MS:0}

  # Chuẩn log có Correlation ID xuyên dịch vụ
  logging.pattern.console=%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [cid=%X{correlationId:-none}] %logger{36} - %msg%n
  ```
- [ ] **2. Cập nhật `com.pitchos.pitch.security.SecurityConfig`:**
  - Mở `permitAll()` cho `/actuator/health`, `/actuator/health/**`, `/actuator/info`, `/actuator/metrics`, `/actuator/metrics/**`.
- [ ] **3. Tạo `com.pitchos.pitch.config.CorrelationIdFilter` (kế thừa `OncePerRequestFilter`):**
  - Đọc header `X-Correlation-ID` do Booking Service gửi sang (nếu gọi trực tiếp không có header thì tự sinh UUID).
  - Đặt vào `MDC.put("correlationId", cid)` và gán lại header `X-Correlation-ID` cho response.
  - Ghi log kết thúc mỗi request kèm `instanceId` (`pitchos.instance-id`) và thời gian xử lý:
    `[instance={}] {} {} -> status={} duration={}ms`
  - Gọi `MDC.clear()` trong `finally`.

### B. Xây dựng Cơ chế Mô phỏng Provider Phản hồi Chậm (Chỉ dành cho Test — Kịch bản 4)
> ⚠️ **Lưu ý quan trọng từ đề bài TH9–10 (Mục 8.2 KB4):** Chỉ được kích hoạt trong môi trường kiểm thử, **tuyệt đối tắt mặc định** để không ảnh hưởng vận hành thực tế.

- [ ] Trong `com.pitchos.pitch.service.PitchService` (tại hàm lấy thông tin sân theo ID — `GET /api/v1/pitches/{id}`):
  - Inject `@Value("${pitchos.test.delay.enabled:false}") boolean testDelayEnabled` và `@Value("${pitchos.test.delay.ms:0}") long testDelayMs`.
  - Khi `testDelayEnabled && testDelayMs > 0`:
    - Ghi log `WARN`: `[TEST-ONLY DELAY] Simulating slow provider on instance={} delay={}ms for pitchId={}`.
    - Thực hiện `Thread.sleep(testDelayMs)` (bắt `InterruptedException` và khôi phục `Thread.currentThread().interrupt()`).
  - Khi `testDelayEnabled == false` (mặc định): không thực hiện bất kỳ delay nào.
- [ ] *(Gợi ý tiện lợi cho test)* Kiểm tra kỹ: khi bật `PITCH_TEST_DELAY_ENABLED=true` và `PITCH_TEST_DELAY_MS=5000` (5 giây), Booking Service (đang cấu hình `read-timeout=3000ms`) phải chủ động ngắt kết nối sau ~3 giây và trả `503 Service Unavailable` mà không bị treo vô hạn.

### C. Mở rộng Automated Tests trong `pitchos-pitch-service/src/test` (Nhiệm vụ 2)
- [ ] Giữ xanh toàn bộ 10 test hiện có và bổ sung tối thiểu 4–5 test mới:
  - `TC-NEG-PITCH-01`: Tạo sân với `pricePerHour <= 0` hoặc thiếu `name` → `400 Bad Request`.
  - `TC-NEG-PITCH-02`: Khách hàng role `user` gọi `POST /api/v1/pitches` hoặc `PATCH /api/v1/pitches/{id}/status` → `403 Forbidden`.
  - `TC-BIZ-PITCH-01`: Cập nhật trạng thái sân sang `bao_tri` → `GET /api/v1/pitches/{id}` trả đúng `status = bao_tri` (phục vụ KB2 của Nhật).
  - `TC-OBS-PITCH-01`: Gửi request kèm header `X-Correlation-ID: test-cid-123` → Response trả về đúng header `X-Correlation-ID: test-cid-123`.
  - `TC-INT-PITCH-DELAY`: Kiểm chứng khi `pitchos.test.delay.enabled=false` thì phản hồi nhanh bình thường; khi bật ở test riêng thì thực sự có trễ theo cấu hình.
- [ ] Xác minh chạy xanh 100%:
  ```powershell
  cd pitchos-pitch-service; mvn test
  ```

### D. Cập nhật `docker-compose.yml` và `.env.example`
- [ ] Thêm 2 biến cấu hình (mặc định tắt) vào `.env.example` và khối `environment:` của `pitchos-pitch-service-1`, `pitchos-pitch-service-2`:
  ```yaml
  PITCH_TEST_DELAY_ENABLED: ${PITCH_TEST_DELAY_ENABLED:-false}
  PITCH_TEST_DELAY_MS: ${PITCH_TEST_DELAY_MS:-0}
  ```
- [ ] Chuyển Docker `healthcheck` của các Java service (`auth`, `pitch-1`, `pitch-2`, `booking`) sang gọi `/actuator/health/readiness` để Docker đánh giá đúng mức độ sẵn sàng cả kết nối DB (giữ nguyên `pitchos-service-registry` dùng `/actuator/health`).
- [ ] Xác nhận sau khi test xong KB4 phải đưa `PITCH_TEST_DELAY_ENABLED=false` và `PITCH_TEST_DELAY_MS=0` trước khi commit/nộp bài!

---

## 📝 3. ĐẦU VIỆC THỰC NGHIỆM & BÁO CÁO (`docs/th9-10/04_SLOW_PROVIDER_LINH.md`)

- [ ] **Thực nghiệm & viết báo cáo Kịch bản 4 (Provider phản hồi chậm):**
  1. Dựng toàn bộ hệ thống với biến tạm `PITCH_TEST_DELAY_ENABLED=true`, `PITCH_TEST_DELAY_MS=5000`.
  2. Phối hợp với Nhật gọi `POST /api/v1/bookings` từ Postman/curl.
  3. Thu thập bằng chứng:
     - Thời gian phản hồi phía Booking (~3000ms bị cắt bởi `read-timeout`, trả `503`) so với thời gian xử lý thực trên Pitch (~5000ms trong log `[TEST-ONLY DELAY]`).
     - Chứng minh Booking không bị treo vô hạn và bảng `bookings` không sinh bản ghi rác.
     - Phân tích tác động nếu bật Retry không kiểm soát khi Provider đang chậm (tăng gấp đôi/gấp ba tổng thời gian chờ & làm nghẽn thread pool của Provider).
  4. Tắt delay (`false`/`0`), khởi động lại Pitch và xác nhận thời gian phản hồi trở lại mức bình thường (< 100ms).
- [ ] **Thực nghiệm bổ trợ Kịch bản 7 (Correlation ID phía Provider) & Cân bằng tải:**
  - Chụp log từ cả `pitchos-pitch-service-1` và `pitchos-pitch-service-2` thể hiện rõ `[cid=...]` khớp với Booking, `[instance=pitch-instance-1/2]` và `duration=...ms`.
- [ ] **Gửi dữ liệu đầu vào cho nhóm:**
  - Gửi danh sách Test Cases phần Pitch (chuẩn 14 trường) + ảnh bằng chứng cho **Hoàng** đưa vào `01_TEST_PLAN_HOANG.md` và `02_TEST_EXECUTION_REPORT_HOANG.md`.
  - Gửi ảnh log trước/sau khi có Correlation ID + timing trên Pitch cho **Hùng** đưa vào `06_IMPROVEMENT_HUNG.md`.

---

## ✅ 4. CHECKLIST NGHIỆM THU TRƯỚC KHI MERGE
- [ ] `mvn test` tại `pitchos-pitch-service` đạt PASS 100%.
- [ ] `docker compose up -d --build` khởi chạy xanh cả 8 container (`healthy`), kiểm tra `/actuator/health/liveness`, `/readiness`, `/actuator/metrics` trên cả cổng `8082` và `8084`.
- [ ] Khi chạy KB4 (delay 5000ms), log Pitch ghi rõ `[TEST-ONLY DELAY]` và `[cid=...]`; **sau khi test đã đặt lại mặc định `false` / `0`**.
- [ ] Hoàn thành file báo cáo `docs/th9-10/04_SLOW_PROVIDER_LINH.md` và lưu ảnh minh chứng vào `docs/th9-10/evidence/`.
