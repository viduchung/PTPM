# 👑 BẢNG NHIỆM VỤ CÁ NHÂN: HOÀNG (NHÓM TRƯỞNG) — BÀI THỰC HÀNH 9–10
## HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM HƯỚNG DỊCH VỤ (SOA / MICROSERVICES 2026)
### ĐỀ TÀI: HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN — PITCHOS

> **HỌ VÀ TÊN:** HOÀNG (Nhóm trưởng)  
> **VAI TRÒ:** Kiến trúc sư hệ thống, Phụ trách `pitchos-auth-service`, `pitchos-service-registry`, Kế hoạch kiểm thử & Tổng hợp báo cáo  
> **VÙNG MÃ NGUỒN SỞ HỮU:** `pitchos-auth-service/`, `pitchos-service-registry/`, `docs/th9-10/01_TEST_PLAN_HOANG.md`, `docs/th9-10/02_TEST_EXECUTION_REPORT_HOANG.md`  
> **NHÁNH GIT LÀM VIỆC:** `th9-hoang`  
> **THỜI HẠN THỰC HIỆN:** 02 tuần (Theo [KE_HOACH_TH9_10.md](file:///c:/Users/viduc/Downloads/PTPM/KE_HOACH_TH9_10.md))

---

## 🎯 1. TRỌNG TÂM NHIỆM VỤ CỦA HOÀNG TRONG TH9–10

1. **Chủ trì Nhiệm vụ 1 (Kế hoạch kiểm thử hệ thống):** Xây dựng Test Plan đủ 10 hạng mục, bảng danh mục dịch vụ, sơ đồ workflow nghiệp vụ chính và khung Test Cases chuẩn **14 trường**.
2. **Bổ sung bộ kiểm thử tự động cho `pitchos-auth-service` (hiện đang 0 test):** Phủ Unit/API/Business/Negative testing bằng JUnit 5 + Mockito + MockMvc.
3. **Chuẩn hóa Giám sát & Bảo mật Log trên Auth Service và Service Registry:** Tách `/actuator/health/liveness` vs `/actuator/health/readiness`, bật `/actuator/metrics`, thêm `CorrelationIdFilter` + log thời gian xử lý, đảm bảo không rò rỉ mật khẩu/JWT.
4. **Chủ trì tổng hợp Test Execution Report (Nhiệm vụ 2):** Gom kết quả chạy thực tế từ 4 thành viên thành bảng báo cáo 5 cột và đối chiếu đầy đủ 7 kịch bản bắt buộc.

---

## 💻 2. ĐẦU VIỆC MÃ NGUỒN CHI TIẾT

### A. Nâng cấp Giám sát & Tracing cho `pitchos-auth-service` (Cổng 8081)
- [ ] **1. Cập nhật `pitchos-auth-service/src/main/resources/application.properties`:**
  - Tách rõ `liveness` và `readiness`, mở `metrics` có kiểm soát (không mở `env`, `heapdump`, `beans`):
    ```properties
    management.endpoints.web.exposure.include=health,info,metrics
    management.endpoint.health.show-details=never
    management.endpoint.health.probes.enabled=true
    management.health.livenessstate.enabled=true
    management.health.readinessstate.enabled=true
    management.endpoint.health.group.liveness.include=livenessState
    management.endpoint.health.group.readiness.include=readinessState,db

    logging.pattern.console=%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [cid=%X{correlationId:-none}] %logger{36} - %msg%n
    ```
- [ ] **2. Cập nhật `com.pitchos.auth.security.SecurityConfig`:**
  - Mở `permitAll()` cho `/actuator/health`, `/actuator/health/**`, `/actuator/info`, `/actuator/metrics`, `/actuator/metrics/**`.
- [ ] **3. Tạo `com.pitchos.auth.config.CorrelationIdFilter` (kế thừa `OncePerRequestFilter`):**
  - Đọc header `X-Correlation-ID` (nếu thiếu thì tự sinh UUID).
  - Gắn `MDC.put("correlationId", cid)` và trả lại header `X-Correlation-ID` trong response.
  - Ghi log thời gian xử lý request (`method`, `uri`, `status`, `durationMs`).
  - Bắt buộc gọi `MDC.clear()` trong `finally`.
- [ ] **4. Rà soát bảo mật Log trong `AuthService`, `AuthController`, `DataInitializer`:**
  - Đảm bảo **tuyệt đối không log** `password`, `rawPassword`, `Authorization` / `Bearer token`, `jwt.secret`, số điện thoại đầy đủ.
  - Chỉ ghi log sự kiện nghiệp vụ an toàn (ví dụ: `Auth login succeeded username={} role={}`, `Auth login failed username={} reason=invalid_credentials`).

### B. Chuẩn hóa Actuator cho `pitchos-service-registry` (Cổng 8761)
- [ ] Cập nhật `pitchos-service-registry/src/main/resources/application.properties`:
  - Bật `management.endpoints.web.exposure.include=health,info,metrics`, `management.endpoint.health.show-details=never`, `management.endpoint.health.probes.enabled=true`.
  - *(Lưu ý: Eureka Server không có MySQL nên `readiness` dùng `readinessState` — giải thích rõ trong báo cáo sự khác biệt với 3 service có DB.)*

### C. Viết bộ Automated Tests cho `pitchos-auth-service` (hiện đang 0 test)
- [ ] Tạo thư mục `pitchos-auth-service/src/test/java/com/pitchos/auth/` và bổ sung `spring-boot-starter-test` (nếu thiếu trong `pom.xml`).
- [ ] **1. `AuthServiceTest` (Unit & Business Testing — JUnit 5 + Mockito):**
  - `TC-BIZ-AUTH-01`: Đăng ký tài khoản mới thành công, mật khẩu được mã hóa BCrypt (không lưu plain-text).
  - `TC-NEG-AUTH-01`: Đăng ký trùng `username` hoặc `email` → ném `BadRequestException` (`400`).
  - `TC-BIZ-AUTH-02`: Đăng nhập đúng tài khoản/mật khẩu → sinh JWT hợp lệ chứa đúng `userId`, `role`.
  - `TC-NEG-AUTH-02`: Đăng nhập sai mật khẩu / tài khoản không tồn tại → ném `UnauthorizedException` (`401`).
- [ ] **2. `AuthControllerTest` (API & Negative Testing — MockMvc):**
  - `TC-API-AUTH-01`: `POST /api/v1/auth/register` dữ liệu hợp lệ → `201 Created`, trả header `X-Correlation-ID`.
  - `TC-API-AUTH-02`: `POST /api/v1/auth/login` hợp lệ → `200 OK`, có `accessToken`, `role`, `userId`.
  - `TC-NEG-AUTH-03`: `POST /api/v1/auth/register` thiếu trường bắt buộc / email sai định dạng → `400 Bad Request`.
  - `TC-NEG-AUTH-04`: `POST /api/v1/auth/login` sai mật khẩu → `401 Unauthorized`.
  - `TC-API-AUTH-03`: Gọi endpoint yêu cầu quyền quản trị (`UserController`) bằng token `user` thường → `403 Forbidden`; không có token → `401 Unauthorized`.
- [ ] Kiểm tra chạy xanh 100%:
  ```powershell
  cd pitchos-auth-service; mvn test
  ```

---

## 📝 3. ĐẦU VIỆC TÀI LIỆU & BÁO CÁO

### A. Viết `docs/th9-10/01_TEST_PLAN_HOANG.md` (Nhiệm vụ 1 — Hoàn thành khung trong Ngày 1–2)
Đảm bảo đầy đủ **10 hạng mục bắt buộc** của Mục 8.1.1:
- [ ] **Bảng danh mục dịch vụ PitchOS:** Liệt kê Eureka (`8761`), Auth (`8081`), Pitch ×2 (`8082`/`8084`), Booking (`8083`), 3 MySQL (`3307`/`3308`/`3309`); chỉ rõ **Consumer / Provider**, DB sở hữu, phụ thuộc.
- [ ] **Sơ đồ Workflow nghiệp vụ chính:** (1) Đăng nhập lấy JWT; (2) Đặt sân `Client → Booking → Pitch` (kèm `X-Correlation-ID`, `Idempotency-Key`); (3) Chủ sân duyệt/từ chối đơn.
- [ ] **Phạm vi & Chiến lược kiểm thử (Test Plan):** Công cụ (JUnit 5, Mockito, MockMvc, WireMock, Postman, Docker Compose, Actuator), môi trường test, tiêu chí PASS/FAIL, ranh giới bảo mật test-only delay.
- [ ] **Danh mục Test Cases chuẩn 14 trường (Mục 8.3):** Tổng hợp đủ tối thiểu **≥ 21 Test Cases** chia đúng 6 loại:
  - `API Testing` (≥ 5 TC: Auth + Pitch + Booking)
  - `Business Testing` (≥ 5 TC: tính tiền theo giờ, trạng thái `cho_duyet`/`da_duyet`/`tu_choi`, chặn trùng lịch, bảo vệ sân `bao_tri`, đăng ký/đăng nhập)
  - `Integration Testing` (≥ 5 TC: đặt sân xuyên dịch vụ, 404 sân không tồn tại, 400 sân bảo trì, 502 giá âm/null, truyền `X-Correlation-ID` qua Feign, gửi lặp `Idempotency-Key`)
  - `Negative Testing` (≥ 3 TC: sai mật khẩu 401, sai quyền RBAC 403, `endTime <= startTime` 400, giá sân ≤ 0)
  - `Failure Testing` (≥ 2 TC: dừng cả 2 Pitch → 503; Provider chậm 5s > timeout 3s; dừng `mysql-pitch`)
  - `Recovery Testing` (≥ 1 TC: bật lại Pitch & MySQL → `readiness` `UP` → đặt sân thật thành công)

### B. Viết `docs/th9-10/02_TEST_EXECUTION_REPORT_HOANG.md` (Nhiệm vụ 2 — Ngày 10–13)
- [ ] Tổng hợp **Bảng kết quả thực thi chuẩn 5 cột** (`Test Case ID | Expected | Actual | Status | Evidence`) từ kết quả chạy thật của cả 4 thành viên.
- [ ] Thống kê số lượng Automated Test (`mvn test` của Auth + Pitch + Booking) và Postman Collection (`21+ TC`), tỷ lệ PASS/FAIL.
- [ ] Kiểm tra chéo không còn test case nào thiếu bằng chứng ảnh/log/DB trong `docs/th9-10/evidence/`.
- [ ] Cung cấp bằng chứng trước/sau cải tiến bộ test Auth (từ 0 test → có bộ test tự động) cho Hùng đưa vào `06_IMPROVEMENT_HUNG.md`.

---

## ✅ 4. CHECKLIST NGHIỆM THU TRƯỚC KHI MERGE
- [ ] `mvn test` tại `pitchos-auth-service` đạt PASS 100% (≥ 8 test cases).
- [ ] `GET http://localhost:8081/actuator/health/liveness` và `/readiness` và `/actuator/metrics/http.server.requests` hoạt động; `/actuator/env` trả `404` (đã khóa).
- [ ] Response của `POST /api/v1/auth/login` có header `X-Correlation-ID`, log console hiển thị `[cid=...]` và **không lộ mật khẩu hay token JWT**.
- [ ] `docs/th9-10/01_TEST_PLAN_HOANG.md` có đủ 14 trường cho từng Test Case và `02_TEST_EXECUTION_REPORT_HOANG.md` có đủ bảng 5 cột.
