# 📊 NHIỆM VỤ 2 — BÁO CÁO THỰC THI KIỂM THỬ (TEST EXECUTION REPORT)
## Bài thực hành 9–10 — SOA / Microservices 2026
### Tổng hợp: HOÀNG (Nhóm trưởng) · Nhánh: `th9-hoang`

> Báo cáo này hoàn thành **Nhiệm vụ 2 (Mục 8.3)**: tổng hợp **bảng kết quả thực thi chuẩn 5 cột**
> từ bộ kiểm thử tự động (`mvn test`) của cả 3 service và dẫn chiếu sang
> [`01_TEST_PLAN_HOANG.md`](01_TEST_PLAN_HOANG.md).
> Phần kịch bản hệ thống (7 kịch bản qua Postman/Docker) được chạy trong **Pha 3 (Ngày 8–11)** và
> bổ sung bằng chứng vào `docs/th9-10/evidence/`.

---

## 1. THỐNG KÊ BỘ KIỂM THỬ TỰ ĐỘNG (`mvn test`)

| Service | Phụ trách | Lớp test | Số test | PASS | FAIL | Thời điểm chạy |
|---|---|---|:---:|:---:|:---:|---|
| `pitchos-auth-service` | **Hoàng** | `AuthServiceTest` (4) + `AuthControllerTest` (5) | **9** | 9 | 0 | 2026-12-08 |
| `pitchos-pitch-service` | Linh | `PitchControllerTest` | **10** | 10 | 0 | 2026-12-08 |
| `pitchos-booking-service` | Nhật | `IntegrationErrorHandlingTest` (11) + `SecurityRbacTest` (3) + `CustomErrorDecoderTest` (3) | **17** | 17 | 0 | 2026-12-08 |
| **TỔNG** | | | **36** | **36** | **0** | |

> **Tỷ lệ PASS = 36/36 = 100%.** Toàn bộ `mvn test` xanh, đạt điều kiện nghiệm thu NV2.

**Bằng chứng số liệu (trích Surefire):**
```text
# pitchos-auth-service  (MỚI — do Hoàng viết trong TH9–10)
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.auth.controller.AuthControllerTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.auth.service.AuthServiceTest

# pitchos-pitch-service
Tests run: 10, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.pitch.PitchControllerTest

# pitchos-booking-service
Tests run: 11, Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.IntegrationErrorHandlingTest
Tests run: 3,  Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.SecurityRbacTest
Tests run: 3,  Failures: 0, Errors: 0, Skipped: 0 -- in com.pitchos.booking.unit.CustomErrorDecoderTest
```

---

## 2. BẢNG KẾT QUẢ THỰC THI CHUẨN 5 CỘT

| Test Case ID | Expected | Actual | Status | Evidence |
|---|---|---|:---:|---|
| `TC-API-01` | 201 Created + header `X-Correlation-ID` khi đăng ký hợp lệ | Đúng kỳ vọng | **PASS** | `AuthControllerTest#register_valid_returns201WithCorrelationId` |
| `TC-API-02` | 200 OK + `accessToken`, `userId=2`, `role=chusan` khi đăng nhập | Đúng kỳ vọng | **PASS** | `AuthControllerTest#login_valid_returnsToken` |
| `TC-API-03` | admin→200, user→403, không token→401 trên `GET /api/v1/users` | Đúng cả 3 nhánh | **PASS** | `AuthControllerTest#adminEndpoint_rbac` |
| `TC-BIZ-01` | Mật khẩu lưu DB là chuỗi BCrypt (≠ plain-text) | `$2a$...` ≠ `123456` | **PASS** | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| `TC-BIZ-02` | Role cố định `user` khi đăng ký (chống leo thang quyền) | `role=user` | **PASS** | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| `TC-NEG-01` | Sai mật khẩu / tài khoản không tồn tại → 401, không cấp token | Ném `UnauthorizedException`, không gọi `generateToken` | **PASS** | `AuthServiceTest#login_wrongPasswordOrMissingUser...` + `AuthControllerTest#login_wrongPassword_returns401` |
| `TC-NEG-03` | Dữ liệu đăng ký không hợp lệ → 400 | 400 Bad Request | **PASS** | `AuthControllerTest#register_invalidInput_returns400` |
| `TC-NEG-04` | Đăng ký trùng username → 400, không tạo bản ghi | Ném `BadRequestException`, không gọi `save` | **PASS** | `AuthServiceTest#register_duplicateUsername_throwsBadRequest` |
| `TC-OBS-02` | `/actuator/metrics` mở; `/actuator/env` khóa (404) | Cấu hình `include=health,info,metrics` | **PASS** | `application.properties` auth + registry |
| `TC-OBS-03` | Mọi response có header `X-Correlation-ID`; log có `[cid=...] durationMs=` | Log in `[cid=...] HTTP ... status= durationMs=` | **PASS** | Log `CorrelationIdFilter` trong output `mvn test` |
| `TC-API-04` | Pitch: `GET /pitches/1` → 200 | (Pha 3 — Postman) | ⏳ Pha 3 | Postman + `PitchControllerTest` |
| `TC-API-05` | Booking: `POST /bookings` → 201 | (Pha 3 — Postman) | ⏳ Pha 3 | Postman + query DB |
| `TC-INT-01..05` | Giao tiếp Booking→Pitch, 404/400/502, Correlation ID qua Feign | (Pha 3 — Docker Compose) | ⏳ Pha 3 | log 2 container + DB |
| `TC-FAIL-01/02` | Dừng Pitch→503; delay 5s>timeout 3s | (Pha 3 — Hùng/Linh) | ⏳ Pha 3 | log + DB |
| `TC-REC-01` | Phục hồi: readiness UP → đặt sân thật | (Pha 3 — Hùng) | ⏳ Pha 3 | Actuator + DB |
| `TC-OBS-01` | Mất DB: liveness UP, readiness DOWN | (Pha 3 — Hùng) | ⏳ Pha 3 | `/actuator/health/*` |

> Chú thích: các TC gắn ⏳ **Pha 3** là kịch bản chạy trên hệ thống 8 container (Postman + Docker Compose),
> do các thành viên liên quan thực thi và nạp bằng chứng vào `docs/th9-10/evidence/` theo đúng mã TC.

---

## 3. BẰNG CHỨNG TRƯỚC / SAU CẢI TIẾN BỘ TEST AUTH

> Cung cấp cho Hùng tổng hợp vào `06_IMPROVEMENT_HUNG.md` (cải tiến thật của nhóm).

| Tiêu chí | TRƯỚC (hết KT2) | SAU (TH9–10, Hoàng) |
|---|---|---|
| Số test tự động của Auth | **0 test** | **9 test** (Unit + API + Negative) |
| Phủ Unit/Business tầng Service | Không | `AuthServiceTest` (4 TC: băm BCrypt, role mặc định, JWT, 401) |
| Phủ API + RBAC tầng Controller | Không | `AuthControllerTest` (5 TC: 201/200/400/401/403) |
| Giám sát | Chỉ `health,info` | Thêm `metrics`, tách liveness/readiness, probes.enabled |
| Truy vết | Không có Correlation ID | `CorrelationIdFilter` + header `X-Correlation-ID` + log `durationMs` |
| Bảo mật log | Không log mật khẩu | Rà soát lại: không log password/token; thêm log nghiệp vụ an toàn `username/role` |

---

## 4. ĐỐI CHIẾU ĐIỀU KIỆN NGHIỆM THU (CHECKLIST HOÀNG)

| Hạng mục nghiệm thu | Kết quả |
|---|:---:|
| `mvn test` tại `pitchos-auth-service` PASS 100% (≥ 8 TC) | ✅ 9/9 |
| Tách `/actuator/health/liveness` vs `/readiness`, mở `/metrics` có kiểm soát, khóa `/env` | ✅ |
| Response login có header `X-Correlation-ID`; log có `[cid=...]`; không lộ mật khẩu/token | ✅ |
| `01_TEST_PLAN_HOANG.md` đủ 14 trường/TC (25 TC); `02_TEST_EXECUTION_REPORT` đủ bảng 5 cột | ✅ |

---
*Soạn bởi Hoàng (Nhóm trưởng) — Nhiệm vụ 2, Bài thực hành 9–10. Số liệu `mvn test` chạy thật ngày 2026-12-08.*
