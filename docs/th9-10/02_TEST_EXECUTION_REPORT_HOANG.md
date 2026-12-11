# 📊 NHIỆM VỤ 2 — BÁO CÁO THỰC THI KIỂM THỬ (TEST EXECUTION REPORT)
## Bài thực hành 9–10 — SOA / Microservices 2026
### Tổng hợp: HOÀNG (Nhóm trưởng)

> Báo cáo này hoàn thành **Nhiệm vụ 2 (Mục 8.3)**: tổng hợp **bảng kết quả thực thi chuẩn 5 cột**
> từ kết quả chạy thực tế của cả 4 thành viên, dẫn chiếu sang
> [`01_TEST_PLAN_HOANG.md`](01_TEST_PLAN_HOANG.md).
>
> **Mốc cập nhật:** 2026-12-11, sau khi đã gộp đủ 4 nhánh về `main` (PR #10 `th9-hoang`,
> PR #11 `th9-linh`, PR #12 `nhat-ngu` và commit `7e939ac` của Hùng).

---

## 1. THỐNG KÊ BỘ KIỂM THỬ TỰ ĐỘNG (`mvn test`)

| Service | Phụ trách | Lớp test | Số test | PASS | FAIL |
|---|---|---|:---:|:---:|:---:|
| `pitchos-auth-service` | **Hoàng** | `AuthControllerTest` (5) + `AuthServiceTest` (4) | **9** | 9 | 0 |
| `pitchos-pitch-service` | Linh | `PitchControllerTest` (16) + `PitchDelayTest` (1) | **17** | 17 | 0 |
| `pitchos-booking-service` | Nhật | `CommunicationIntegrationTest` (18) + `IntegrationErrorHandlingTest` (11) + `PitchProviderWireMockTest` (4) + `SecurityRbacTest` (3) + `BookingServiceIdempotencyTest` (3) + `CorrelationIdFeignInterceptorTest` (2) + `CustomErrorDecoderTest` (3) | **44** | 44 | 0 |
| **TỔNG** | | | **70** | **70** | **0** |

> **Tỷ lệ PASS = 70/70 = 100%.** Cả 3 service đều `BUILD SUCCESS`, đạt điều kiện nghiệm thu NV2.

**So sánh tiến độ bộ kiểm thử tự động:**

| Mốc | Auth | Pitch | Booking | Tổng |
|---|:---:|:---:|:---:|:---:|
| Hết KT2 (baseline) | 0 | 10 | 17 | 27 |
| **TH9–10 (hiện tại)** | **9** | **17** | **44** | **70** |

**Lưu ý khi chạy lại (quan trọng cho cả nhóm):** Nhật bổ sung dependency mới
`org.wiremock:wiremock-standalone:3.13.1`. Lần đầu chạy `mvn test` ở
`pitchos-booking-service` **phải có mạng** để tải; chạy `mvn -o test` (offline) khi chưa có
trong `~/.m2` sẽ báo `BUILD FAILURE` do không resolve được dependency — đây **không phải lỗi code**.

---

## 2. BẢNG KẾT QUẢ THỰC THI CHUẨN 5 CỘT

### 2.1 Các Test Case đã chạy thật và PASS (bằng chứng: bộ test tự động)

| Test Case ID | Expected | Actual | Status | Evidence |
|---|---|---|:---:|---|
| `TC-API-01` | 201 Created + header `X-Correlation-ID` khi đăng ký hợp lệ | Đúng kỳ vọng | **PASS** | `AuthControllerTest#register_valid_returns201WithCorrelationId` |
| `TC-API-02` | 200 OK + `accessToken`, `userId=2`, `role=chusan` | Đúng kỳ vọng | **PASS** | `AuthControllerTest#login_valid_returnsToken` |
| `TC-API-03` | admin→200, user→403, không token→401 trên `GET /api/v1/users` | Đúng cả 3 nhánh | **PASS** | `AuthControllerTest#adminEndpoint_rbac` |
| `TC-API-04` | `GET /api/v1/pitches/1` → 200 + thông tin sân | Đúng kỳ vọng | **PASS** | `PitchControllerTest` Ca 2 |
| `TC-API-05` | `POST /api/v1/bookings` hợp lệ → 201 + đơn `cho_duyet` | Đúng kỳ vọng | **PASS** | `IntegrationErrorHandlingTest` IT01 |
| `TC-BIZ-01` | Mật khẩu lưu DB là chuỗi BCrypt (≠ plain-text) | `$2a$...` ≠ `123456` | **PASS** | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| `TC-BIZ-02` | Role cố định `user` khi đăng ký (chống leo thang quyền) | `role=user` | **PASS** | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| `TC-BIZ-03` | `totalPrice` = số giờ × đơn giá lấy từ Provider | Đúng kỳ vọng | **PASS** | `IntegrationErrorHandlingTest` IT01 |
| `TC-BIZ-05` | Gửi lặp cùng khung giờ → lần 2 bị chặn trùng lịch 400, DB 1 bản ghi | Đúng kỳ vọng | **PASS** | `IntegrationErrorHandlingTest` IT06 + `CommunicationIntegrationTest` TC-BIZ-IDEM-06 |
| `TC-INT-01` | Đặt sân xuyên dịch vụ Booking→Pitch → 201, cid xuyên suốt | Đúng kỳ vọng | **PASS** | `IntegrationErrorHandlingTest` IT01 + `PitchProviderWireMockTest` TC-INT-CID |
| `TC-INT-02` | Sân không tồn tại → Provider 404 → Consumer 404, DB sạch | Đúng kỳ vọng; gọi Provider đúng 1 lần (không retry) | **PASS** | `IntegrationErrorHandlingTest` IT02 + `PitchProviderWireMockTest` TC-INT-404 + `CustomErrorDecoderTest` |
| `TC-INT-03` | Sân `bao_tri` → 400 Bad Request (lỗi nghiệp vụ), DB sạch | Đúng kỳ vọng | **PASS** | `IntegrationErrorHandlingTest` IT03c + `PitchControllerTest` TC-BIZ-PITCH-01 |
| `TC-INT-04` | Đơn giá Provider ≤ 0 hoặc null → 502 Bad Gateway, DB sạch | Đúng kỳ vọng cả 2 nhánh | **PASS** | `IntegrationErrorHandlingTest` IT03a/IT03b + `PitchProviderWireMockTest` TC-INT-502 |
| `TC-INT-05` | `X-Correlation-ID` do client gửi được Feign chuyển sang Pitch rồi quay về | Đúng kỳ vọng | **PASS** | `PitchProviderWireMockTest` TC-INT-CID + `CorrelationIdFeignInterceptorTest` + `CommunicationIntegrationTest` TC-OBS-CID-01 |
| `TC-NEG-01` | Sai mật khẩu / tài khoản không tồn tại → 401, không cấp token | Ném `UnauthorizedException`, không gọi `generateToken` | **PASS** | `AuthServiceTest#login_wrongPasswordOrMissingUser...` + `AuthControllerTest#login_wrongPassword_returns401` |
| `TC-NEG-02` | Token `user` gọi API admin → 403 Forbidden | 403 | **PASS** | `AuthControllerTest#adminEndpoint_rbac` + `SecurityRbacTest` |
| `TC-NEG-03` | Dữ liệu đăng ký không hợp lệ → 400 | 400 Bad Request | **PASS** | `AuthControllerTest#register_invalidInput_returns400` |
| `TC-NEG-04` | Đăng ký trùng username → 400, không tạo bản ghi | Ném `BadRequestException`, không gọi `save` | **PASS** | `AuthServiceTest#register_duplicateUsername_throwsBadRequest` |
| `TC-FAIL-01` | Provider hết instance trên Eureka → 503, Booking vẫn sống, DB sạch | Đúng kỳ vọng (mức test) | **PASS** | `IntegrationErrorHandlingTest` IT04 + `CommunicationIntegrationTest` TC-INT-RETRY-04 |
| `TC-FAIL-02` | Provider trễ 5s > `read-timeout=3000ms` → 503 sau ~3s, không retry, DB sạch | Đúng kỳ vọng | **PASS** | `PitchProviderWireMockTest` TC-INT-DELAY + `IntegrationErrorHandlingTest` IT05 + `PitchDelayTest` |
| `TC-OBS-02` | `/actuator/metrics` mở; `/actuator/env` khóa (404) | Đúng kỳ vọng | **PASS** | `PitchControllerTest` TC-OBS-PITCH-02 + `CommunicationIntegrationTest` TC-OBS-01/TC-OBS-02 |
| `TC-OBS-03` | Mọi response có `X-Correlation-ID`; log có `[cid=...] durationMs=` | Đúng kỳ vọng; request bị 401 vẫn có cid | **PASS** | Log `CorrelationIdFilter` + `PitchControllerTest` TC-OBS-PITCH-01 + `CommunicationIntegrationTest` TC-OBS-CID-01..04 |

### 2.2 Các Test Case bổ sung ngoài kế hoạch (nhóm làm vượt yêu cầu)

| Test Case ID | Expected | Actual | Status | Evidence |
|---|---|---|:---:|---|
| `TC-INT-IDEM-01` | Gửi 2 lần cùng `Idempotency-Key` → 201 rồi 200 + `X-Idempotency-Replayed`, DB 1 bản ghi | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |
| `TC-INT-IDEM-02/03` | Trùng khóa nhưng khác `pitchId` / khác người dùng → 409 Conflict, không lộ đơn | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` + `BookingServiceIdempotencyTest` |
| `TC-INT-IDEM-05` | 8 request đồng thời cùng khóa → đúng 1 đơn, 7 lần trả lại | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |
| `TC-INT-RETRY-02` | Provider trả 404 → **không** retry, gọi đúng 1 lần | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |
| `TC-INT-RETRY-03` | Read timeout → **không** retry lệnh ghi, 503, DB sạch | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |
| `TC-INT-CB-01/02` | 5 lỗi hạ tầng → mạch OPEN → HALF_OPEN → CLOSED; lỗi 404 nghiệp vụ không mở mạch | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |
| `TC-OBS-CID-03` | `X-Correlation-ID` chứa ký tự lạ → thay bằng UUID (chống giả mạo log) | Đúng kỳ vọng | **PASS** | `CommunicationIntegrationTest` |

### 2.3 Các Test Case CHƯA chạy — cần hệ thống 8 container (Pha 3)

| Test Case ID | Expected | Actual | Status | Ghi chú |
|---|---|---|:---:|---|
| `TC-BIZ-04` | Chủ sân duyệt/từ chối đơn → `da_duyet`/`tu_choi`; user thường → 403 | Chưa có kết quả | ⏳ **CHƯA CHẠY** | **Chưa có test tự động** cho chuyển trạng thái duyệt/từ chối (test hiện chỉ phủ `cho_duyet`) |
| `TC-REC-01` | Bật lại Pitch & MySQL → `readiness` UP → đặt sân thật thành công | Chưa có kết quả | ⏳ **CHƯA CHẠY** | Cần Docker Compose — `05_FAILURE_RECOVERY_HUNG.md` |
| `TC-OBS-01` | Dừng `mysql-pitch` → `liveness`=UP nhưng `readiness`=DOWN | Chưa có kết quả | ⏳ **CHƯA CHẠY** | Cần Docker Compose — `03_MONITORING_HUNG.md` còn `[Chờ chạy]` |
| `TC-OBS-04` | Đo 20 request: Min/Avg/P95/Max + phân bổ 2 instance Pitch | Chưa có kết quả | ⏳ **CHƯA CHẠY** | Script `test-performance.bat` đã có, chưa đo |
| `TC-FAIL-01` *(mức container)* | `docker compose stop` cả 2 Pitch → 503 thật trên hệ thống | Chưa có kết quả | ⏳ **CHƯA CHẠY** | Đã PASS ở mức test (mục 2.1), còn thiếu bằng chứng container |
| `KB7` *(log đa container)* | Cùng `cid` xuất hiện trong log 2 container Booking & Pitch | Chưa có kết quả | ⏳ **CHƯA CHẠY** | `03_MONITORING_HUNG.md` còn `[Chờ dán log]` |

---

## 3. TÌNH TRẠNG BẰNG CHỨNG (`docs/th9-10/evidence/`)

| Hạng mục | Tình trạng |
|---|---|
| Thư mục `evidence/` | ⚠️ **Chỉ có `.gitkeep`** — chưa có ảnh/log/query DB nào |
| Bằng chứng cần bổ sung | Ảnh Postman theo mã TC, ảnh Actuator `liveness`/`readiness`, log 2 container theo `cid`, ảnh `SELECT` bảng `bookings` trước/sau lỗi |

**Rà soát chéo các báo cáo thành viên (số chỗ còn để trống):**

| Báo cáo | Chỗ trống `[Chờ chạy]/[Chờ đo]/[Chờ dán]` |
|---|:---:|
| `03_MONITORING_HUNG.md` | 15 |
| `05_FAILURE_RECOVERY_HUNG.md` | 17 |
| `06_IMPROVEMENT_HUNG.md` | 8 |
| `04_SLOW_PROVIDER_LINH.md` | 3 |
| `04_COMMUNICATION_NHAT.md` | 2 |
| `01_TEST_PLAN_HOANG.md` / `02_TEST_EXECUTION_REPORT_HOANG.md` | 0 |

> **Kết luận kiểm chéo:** phần **mã nguồn và kiểm thử tự động đã hoàn tất 100% (70/70 PASS)**.
> Việc còn lại của Pha 3 là **chạy hệ thống 8 container để thu bằng chứng** cho các kịch bản
> KB3, KB4 (mức container), KB6, KB7 và đo hiệu năng 20 request.

---

## 4. BẰNG CHỨNG TRƯỚC / SAU CẢI TIẾN BỘ TEST AUTH (cung cấp cho `06_IMPROVEMENT_HUNG.md`)

| Tiêu chí | TRƯỚC (hết KT2) | SAU (TH9–10, Hoàng) |
|---|---|---|
| Số test tự động của Auth | **0 test** | **9 test** (Unit + API + Negative) |
| Phủ Unit/Business tầng Service | Không | `AuthServiceTest` (4 TC: băm BCrypt, role mặc định, JWT, 401) |
| Phủ API + RBAC tầng Controller | Không | `AuthControllerTest` (5 TC: 201/200/400/401/403) |
| Giám sát | Chỉ `health,info` | Thêm `metrics`, tách liveness/readiness, `probes.enabled=true` |
| Truy vết | Không có Correlation ID | `CorrelationIdFilter` + header `X-Correlation-ID` + log `durationMs` |
| Bảo mật log | Không log mật khẩu | Rà soát lại: không log password/token; thêm log nghiệp vụ an toàn `username/role` |

---

## 5. ĐỐI CHIẾU ĐIỀU KIỆN NGHIỆM THU (CHECKLIST HOÀNG)

| Hạng mục nghiệm thu | Kết quả |
|---|:---:|
| `mvn test` tại `pitchos-auth-service` PASS 100% (≥ 8 TC) | ✅ 9/9 |
| Tách `/actuator/health/liveness` vs `/readiness`, mở `/metrics`, khóa `/env` | ✅ |
| Response có header `X-Correlation-ID`; log có `[cid=...]`; không lộ mật khẩu/token | ✅ |
| `01_TEST_PLAN_HOANG.md` đủ 14 trường/TC (25 TC); báo cáo này đủ bảng 5 cột | ✅ |
| Tổng hợp kết quả chạy thật của cả 4 thành viên | ✅ 70/70 PASS (phần container còn chờ Pha 3) |

---
*Soạn bởi Hoàng (Nhóm trưởng) — Nhiệm vụ 2, Bài thực hành 9–10.*
*Số liệu `mvn test` chạy thật trên `main` tại commit `c9f0d79`, ngày 2026-12-11.*
