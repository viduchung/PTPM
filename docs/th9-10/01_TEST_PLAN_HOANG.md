# 📋 NHIỆM VỤ 1 — KẾ HOẠCH KIỂM THỬ HỆ THỐNG PITCHOS (TEST PLAN)
## Bài thực hành 9–10 — SOA / Microservices 2026
### Phụ trách: HOÀNG (Nhóm trưởng) · Nhánh: `th9-hoang`

> Tài liệu này hoàn thành **Nhiệm vụ 1 (Mục 8.1.1)** với đủ **10 hạng mục bắt buộc**:
> (1) Bảng danh mục dịch vụ, (2–4) Sơ đồ workflow nghiệp vụ chính, (5) Phạm vi & đối tượng kiểm thử,
> (6) Chiến lược & công cụ, (7) Môi trường test, (8) Tiêu chí PASS/FAIL, (9) Quy ước mã Test Case,
> (10) Danh mục Test Cases chuẩn 14 trường (≥ 21 TC, đủ 6 loại).

---

## 1. BẢNG DANH MỤC DỊCH VỤ PITCHOS (Service Catalog)

| Dịch vụ | Cổng | Vai trò giao tiếp | CSDL sở hữu | Phụ thuộc |
|---|:---:|---|---|---|
| `pitchos-service-registry` (Eureka) | `8761` | Danh bạ dịch vụ (Service Registry) | — (không có DB) | Không |
| `pitchos-auth-service` | `8081` | **Provider** (cấp JWT, quản lý user) | `pitchos_user_db` (`3307`) | Eureka, MySQL-user |
| `pitchos-pitch-service` (instance 1) | `8082` | **Provider** (thông tin sân) | `pitchos_pitch_db` (`3308`) | Eureka, MySQL-pitch |
| `pitchos-pitch-service` (instance 2) | `8084` | **Provider** (nhân bản để demo HA/failover) | `pitchos_pitch_db` (`3308`) | Eureka, MySQL-pitch |
| `pitchos-booking-service` | `8083` | **Consumer** của Pitch + **Provider** API đặt sân | `pitchos_booking_db` (`3309`) | Eureka, MySQL-booking, **Pitch Service (Feign)** |
| `mysql-user` | `3307` | CSDL | `pitchos_user_db` | — |
| `mysql-pitch` | `3308` | CSDL | `pitchos_pitch_db` | — |
| `mysql-booking` | `3309` | CSDL | `pitchos_booking_db` | — |

**Quan hệ Consumer–Provider trọng tâm:** `Client → Booking (8083) → [OpenFeign] → Pitch (8082/8084)`.
Auth Service là Provider độc lập cấp JWT dùng chung cho cả 3 dịch vụ.

---

## 2. SƠ ĐỒ WORKFLOW NGHIỆP VỤ CHÍNH

### 2.1 Luồng đăng nhập lấy JWT
```text
Client ──POST /api/v1/auth/login {username,password}──▶ Auth Service (8081)
        ◀── 200 OK {accessToken(JWT), tokenType:Bearer, userId, role} ──
  JWT claim: sub=username, userId=<id>, role=<admin|chusan|user> (lowercase, không tiền tố ROLE_)
  (sai mật khẩu / tài khoản không tồn tại → 401 Unauthorized)
```

### 2.2 Luồng đặt sân xuyên dịch vụ (Client → Booking → Pitch)
```text
Client ──POST /api/v1/bookings {pitchId,startTime,endTime}──▶ Booking (8083)
   header: Authorization: Bearer <JWT>, X-Correlation-ID: <cid>, Idempotency-Key: <key>
        │
        ├─[OpenFeign]──GET /api/v1/pitches/{id}──▶ Pitch (8082/8084)   [truyền tiếp X-Correlation-ID]
        │   ◀── 200 {price, status} ─── (404 nếu sân không tồn tại / 400 nếu bao_tri / 502 nếu giá âm)
        │
        ├─ Tính tiền = price × số giờ; kiểm tra trùng khung giờ & Idempotency-Key
        ▼
        ◀── 201 Created {bookingId, totalPrice, status:cho_duyet} ──  (ghi 1 bản ghi vào bookings)
```

### 2.3 Luồng chủ sân duyệt / từ chối đơn
```text
Chủ sân (JWT role=chusan) ──PUT /api/v1/bookings/{id}/approve | /reject──▶ Booking (8083)
        ◀── 200 OK {status: da_duyet | tu_choi} ──  (user thường gọi → 403 Forbidden)
```

---

## 3. PHẠM VI & ĐỐI TƯỢNG KIỂM THỬ

| Hạng mục | Trong phạm vi (In-scope) | Ngoài phạm vi (Out-of-scope) |
|---|---|---|
| Dịch vụ | Auth, Pitch (×2), Booking, Eureka | Giao diện web/mobile (chưa có) |
| Mức kiểm thử | Unit, API, Business, Integration, Negative, Failure, Recovery, Monitoring | Kiểm thử hiệu năng tải cao (stress/load > 100 req/s) |
| Giao tiếp | Đồng bộ Feign Booking→Pitch, Timeout, Idempotency, Correlation ID | Message queue / giao tiếp bất đồng bộ (chưa áp dụng) |
| Dữ liệu | Toàn vẹn `bookings`, `pitches`, `users` | Di trú dữ liệu sản xuất |

---

## 4. CHIẾN LƯỢC & CÔNG CỤ KIỂM THỬ

| Loại kiểm thử | Công cụ | Mô tả cách thực hiện |
|---|---|---|
| Unit / Business | **JUnit 5 + Mockito** | Cô lập tầng Service, giả lập Repository/Encoder/JWT, không cần DB |
| API / Negative (Controller) | **Spring MockMvc** (`@WebMvcTest`) | Nạp chuỗi Security thật, kiểm 200/201/400/401/403 + header |
| Integration (xuyên dịch vụ) | **WireMock** + Postman | Giả lập Provider Pitch (chậm/lỗi), chạy thật qua Docker Compose |
| Giám sát | **Spring Boot Actuator** (`/health`, `/metrics`) | Kiểm liveness/readiness tách biệt, metrics `http.server.requests` |
| Thủ công hệ thống | **Postman Collection** (≥ 21 TC) | Chạy đủ 7 kịch bản bắt buộc trên hệ thống 8 container |
| Kiểm chứng DB | **MySQL `SELECT`** | Xác nhận bảng `bookings` không sinh bản ghi lỗi/trùng |

**Ranh giới bảo mật của cơ chế mô phỏng độ trễ (KB4):** biến `pitchos.test.delay.enabled` mặc định
`false`, chỉ bật tạm trong môi trường test rồi tắt lại ngay — tuyệt đối không commit trạng thái `true`.

---

## 5. MÔI TRƯỜNG KIỂM THỬ

- **Local build xanh:** JDK 17+ (chạy thực tế JDK 21), Maven 3.9.x; mỗi service `mvn test` độc lập.
- **Tích hợp:** Docker Compose 8 container (3 MySQL + Eureka + Auth + Pitch×2 + Booking).
- **Dữ liệu mẫu:** 3 tài khoản (`admin`/`chusan`/`user`, mật khẩu `123456`) nạp qua `DataInitializer`; sân mẫu nạp từ `pitch-init.sql`.

---

## 6. TIÊU CHÍ PASS / FAIL

- **PASS:** `Actual Result` khớp `Expected Result` cả về (a) mã HTTP, (b) nội dung body quan trọng, (c) trạng thái DB (không sinh bản ghi rác/trùng), (d) bằng chứng log/Actuator đúng kỳ vọng.
- **FAIL:** lệch bất kỳ tiêu chí nào ở trên, hoặc dịch vụ treo/không phản hồi trong ngưỡng timeout.
- **Điều kiện nghiệm thu bộ tự động:** `mvn test` của Auth + Pitch + Booking đạt **100% xanh**.

---

## 7. QUY ƯỚC MÃ TEST CASE

| Nhóm | Tiền tố | Tối thiểu |
|---|---|:---:|
| API Testing | `TC-API-xx` | ≥ 5 |
| Business Testing | `TC-BIZ-xx` | ≥ 5 |
| Integration Testing | `TC-INT-xx` | ≥ 5 |
| Negative Testing | `TC-NEG-xx` | ≥ 3 |
| Failure Testing | `TC-FAIL-xx` | ≥ 2 |
| Recovery Testing | `TC-REC-xx` | ≥ 1 |
| Monitoring / Tracing | `TC-OBS-xx` | Khuyến nghị ≥ 3 |

---

## 8. DANH MỤC TEST CASES CHUẨN 14 TRƯỜNG

> Mỗi Test Case ghi đủ 14 trường: **ID · Name · Type · Objective · Preconditions · Input Data · Steps ·
> Expected · Actual · HTTP Status · Execution Status · Evidence · Analysis · Improvement.**
> Cột `Actual` / `Execution Status` của các TC chạy thật được tổng hợp trong
> [`02_TEST_EXECUTION_REPORT_HOANG.md`](02_TEST_EXECUTION_REPORT_HOANG.md). Dưới đây là đặc tả đầy đủ.

### 8.1 API Testing (≥ 5)

**TC-API-01 — Đăng ký tài khoản thành công**
| Trường | Nội dung |
|---|---|
| Name | Register tài khoản user mới |
| Type | API |
| Objective | `POST /api/v1/auth/register` dữ liệu hợp lệ trả 201 + header Correlation ID |
| Preconditions | Auth Service UP; username/email chưa tồn tại |
| Input Data | `{username:khachhang01, email:khachhang01@gmail.com, password:123456, fullName:..., phone:0912345678}` |
| Steps | Gửi POST register → đọc status, header, body |
| Expected | 201 Created; body có `id`, `username`; có header `X-Correlation-ID` |
| Actual | Đúng kỳ vọng (xem báo cáo NV2) |
| HTTP Status | 201 |
| Execution Status | PASS |
| Evidence | `AuthControllerTest#register_valid_returns201WithCorrelationId` + ảnh Postman |
| Analysis | Mật khẩu băm BCrypt trước khi lưu; role cố định `user` |
| Improvement | Đã bổ sung header Correlation ID cho mọi response |

**TC-API-02 — Đăng nhập nhận JWT**
| Trường | Nội dung |
|---|---|
| Name | Login cấp Bearer JWT |
| Type | API | Objective | `POST /api/v1/auth/login` hợp lệ trả 200 + accessToken/userId/role |
| Preconditions | Tài khoản `chusan` tồn tại, mật khẩu `123456` |
| Input Data | `{username:chusan, password:123456}` |
| Steps | Gửi POST login → đọc body JSON |
| Expected | 200 OK; `accessToken` không rỗng, `userId=2`, `role=chusan` |
| Actual | Đúng kỳ vọng | HTTP Status | 200 | Execution Status | PASS |
| Evidence | `AuthControllerTest#login_valid_returnsToken` |
| Analysis | JWT chứa đúng `userId` + `role` lowercase, không tiền tố ROLE_ |
| Improvement | — |

**TC-API-03 — RBAC danh sách user (admin)**
| Trường | Nội dung |
|---|---|
| Name | GET /api/v1/users bằng token admin |
| Type | API · Objective | Token `admin` → 200; token `user` → 403; không token → 401 |
| Preconditions | Auth Service UP |
| Input Data | JWT role=admin / role=user / không header |
| Steps | GET /api/v1/users với từng loại token |
| Expected | admin→200, user→403, none→401 |
| Actual | Đúng kỳ vọng · HTTP Status | 200/403/401 · Execution Status | PASS |
| Evidence | `AuthControllerTest#adminEndpoint_rbac` |
| Analysis | Phân quyền `hasRole("admin")` hoạt động đúng chiều |
| Improvement | — |

**TC-API-04 — Lấy thông tin sân theo ID** (Pitch Service — Linh cung cấp)
| Trường | Nội dung |
|---|---|
| Name | GET /api/v1/pitches/{id} |
| Type | API · Objective | Trả 200 + thông tin sân hợp lệ |
| Preconditions | Pitch Service UP, sân id=1 tồn tại |
| Input Data | `GET /api/v1/pitches/1` |
| Steps | Gọi GET → đọc body |
| Expected | 200 OK; có `price`, `status=hoat_dong` |
| Actual | 200 OK, trả đúng thông tin sân · HTTP Status | 200 · Execution Status | **PASS** (PitchControllerTest Ca 2) |
| Evidence | Postman + `mvn test` Pitch |
| Analysis | — · Improvement | — |

**TC-API-05 — Tạo đơn đặt sân** (Booking Service — Nhật cung cấp)
| Trường | Nội dung |
|---|---|
| Name | POST /api/v1/bookings hợp lệ |
| Type | API · Objective | Trả 201 + đơn `cho_duyet`, tổng tiền đúng |
| Preconditions | Booking + Pitch UP, JWT user hợp lệ |
| Input Data | `{pitchId:1, startTime, endTime}` + Bearer JWT |
| Steps | POST bookings → đọc body + query DB |
| Expected | 201 Created; `status=cho_duyet`; 1 bản ghi trong `bookings` |
| Actual | 201 Created, đơn cho_duyet, tổng tiền đúng · HTTP Status | 201 · Execution Status | **PASS** (IntegrationErrorHandlingTest IT01) |
| Evidence | Postman + query DB · Analysis | — · Improvement | — |

### 8.2 Business Testing (≥ 5)

**TC-BIZ-01 — Băm mật khẩu khi đăng ký**
| Trường | Nội dung |
|---|---|
| Type | Business · Objective | Mật khẩu lưu DB là chuỗi BCrypt, không plain-text |
| Preconditions | Auth Service UP · Input | password=`123456` |
| Steps | register → bắt User trước khi save |
| Expected | `user.password` ≠ `123456`, bắt đầu `$2a$` · Actual | Đúng · HTTP | — · Status | PASS |
| Evidence | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| Analysis | Dùng `BCryptPasswordEncoder.encode()` · Improvement | — |

**TC-BIZ-02 — Role mặc định `user` khi đăng ký**
| Trường | Nội dung |
|---|---|
| Type | Business · Objective | Client không thể tự nâng quyền; role luôn = `user` |
| Input | register (không gửi role) · Steps | register → kiểm role |
| Expected | `role=user` · Actual | Đúng · Status | PASS |
| Evidence | `AuthServiceTest#register_success_passwordEncoded_roleUser` |
| Analysis | Chống leo thang đặc quyền · Improvement | — |

**TC-BIZ-03 — Tính tiền theo giờ** (Booking — Nhật)
| Trường | Nội dung |
|---|---|
| Type | Business · Objective | `totalPrice = price × số giờ` |
| Input | price=200000, 2 giờ · Expected | totalPrice=400000 |
| Actual | totalPrice = số giờ × đơn giá Provider · Status | **PASS** · Evidence | IntegrationErrorHandlingTest IT01 |

**TC-BIZ-04 — Chuyển trạng thái đơn `cho_duyet`→`da_duyet`/`tu_choi`** (Booking — Nhật)
| Trường | Nội dung |
|---|---|
| Type | Business · Objective | Chỉ `chusan`/`admin` duyệt; trạng thái đổi đúng |
| Input | PUT approve/reject · Expected | 200 + status mới; user thường → 403 |
| Actual | Chưa có kết quả · Status | ⏳ **CHƯA CHẠY** · Evidence | Chưa có test tự động cho duyệt/từ chối; cần Postman Pha 3 |

**TC-BIZ-05 — Chặn đặt trùng khung giờ** (Booking — Nhật)
| Trường | Nội dung |
|---|---|
| Type | Business · Objective | Không cho 2 đơn trùng sân + khung giờ |
| Input | 2 request cùng pitchId + khung giờ · Expected | Request 2 bị từ chối (409/400), DB chỉ 1 bản ghi |
| Actual | Lần 2 bị chặn trùng lịch 400, DB 1 bản ghi · Status | **PASS** · Evidence | IntegrationErrorHandlingTest IT06 + TC-BIZ-IDEM-06 |

### 8.3 Integration Testing (≥ 5)

**TC-INT-01 — Đặt sân xuyên dịch vụ Booking→Pitch**
| Trường | Nội dung |
|---|---|
| Type | Integration · Objective | Booking gọi Pitch qua Feign, tạo đơn thành công |
| Preconditions | Cả Booking + Pitch UP · Input | POST bookings pitchId=1 |
| Expected | 201; có `X-Correlation-ID` ở log cả 2 service; 1 bản ghi `cho_duyet` |
| Actual | 201, cid xuyên suốt Booking→Pitch · HTTP | 201 · Status | **PASS** · Evidence | IT01 + PitchProviderWireMockTest TC-INT-CID |

**TC-INT-02 — Sân không tồn tại → 404 ánh xạ đúng**
| Type | Integration · Objective | Pitch trả 404 → Booking ánh xạ 404, DB sạch |
| Input | pitchId=9999 · Expected | 404; không sinh bản ghi · Actual/Status | **PASS** (IT02 + TC-INT-404, gọi Provider đúng 1 lần) |

**TC-INT-03 — Sân bảo trì → 400**
| Type | Integration · Objective | Sân `bao_tri` → từ chối 400, DB sạch |
| Input | pitchId của sân bao_tri · Expected | 400; không sinh bản ghi · Status | **PASS** (IT03c) |

**TC-INT-04 — Giá sân âm/null → 502**
| Type | Integration · Objective | Provider trả giá không hợp lệ → 502 Bad Gateway |
| Input | pitch price ≤ 0 (WireMock) · Expected | 502; DB sạch · Status | **PASS** (IT03a/IT03b + TC-INT-502) |

**TC-INT-05 — Truyền `X-Correlation-ID` qua Feign**
| Type | Integration · Objective | cid do Booking sinh được Feign chuyển sang Pitch |
| Input | POST bookings kèm/không kèm header cid · Expected | Log 2 container cùng cid · Status | **PASS** ở mức test (TC-INT-CID + CorrelationIdFeignInterceptorTest); log 2 container chờ Pha 3 |

### 8.4 Negative Testing (≥ 3)

**TC-NEG-01 — Sai mật khẩu → 401**
| Type | Negative · Objective | Login sai mật khẩu trả 401, không cấp token |
| Input | `{chusan, sai_mat_khau}` · Expected | 401 Unauthorized |
| Actual | Đúng · Status | PASS · Evidence | `AuthServiceTest#login_wrongPassword...` + `AuthControllerTest#login_wrongPassword_returns401` |
| Analysis | Thông báo lỗi chung, không lộ tài khoản nào tồn tại · Improvement | — |

**TC-NEG-02 — Sai quyền RBAC → 403**
| Type | Negative · Objective | Token `user` gọi API admin → 403 |
| Input | GET /api/v1/users + JWT user · Expected | 403 Forbidden |
| Actual | Đúng · Status | PASS · Evidence | `AuthControllerTest#adminEndpoint_rbac` |

**TC-NEG-03 — Dữ liệu đăng ký không hợp lệ → 400**
| Type | Negative · Objective | Thiếu username / email sai định dạng → 400 |
| Input | `{username:"", email:"email-sai", fullName:""}` · Expected | 400 Bad Request |
| Actual | Đúng · Status | PASS · Evidence | `AuthControllerTest#register_invalidInput_returns400` |

**TC-NEG-04 — Đăng ký trùng username → 400**
| Type | Negative · Objective | username đã tồn tại → BadRequestException (400) |
| Input | username đã có · Expected | 400; không tạo bản ghi |
| Actual | Đúng · Status | PASS · Evidence | `AuthServiceTest#register_duplicateUsername_throwsBadRequest` |

### 8.5 Failure Testing (≥ 2) — Chủ trì Hùng, phối hợp

**TC-FAIL-01 — Dừng cả 2 instance Pitch → 503**
| Type | Failure · Objective | Provider không khả dụng → Booking trả 503, không treo, DB sạch |
| Input | docker stop pitch×2 → POST bookings · Expected | 503 Service Unavailable; bookings không tăng · Status | **PASS** ở mức test (IT04 + TC-INT-RETRY-04); bằng chứng container chờ Pha 3 |

**TC-FAIL-02 — Provider chậm 5s > timeout 3s → cắt timeout**
| Type | Failure · Objective | Bật delay test-only 5000ms → Booking cắt timeout sạch |
| Input | PITCH_TEST_DELAY_MS=5000 · Expected | 503 sau ~3s, không retry, không sinh đơn rác · Status | **PASS** (PitchProviderWireMockTest TC-INT-DELAY + IT05 + PitchDelayTest) |

### 8.6 Recovery Testing (≥ 1) — Chủ trì Hùng

**TC-REC-01 — Phục hồi sau sự cố**
| Type | Recovery · Objective | Bật lại Pitch & MySQL → readiness UP → đặt sân thật thành công |
| Input | start pitch + mysql-pitch → chờ readiness UP → POST bookings · Expected | readiness=UP; 201; 1 bản ghi hợp lệ · Status | ⏳ **CHƯA CHẠY** (cần Docker — 05_FAILURE_RECOVERY_HUNG.md) |

### 8.7 Monitoring / Tracing (khuyến nghị ≥ 3)

**TC-OBS-01 — Liveness ≠ Readiness khi mất DB**
| Type | Monitoring · Objective | Dừng MySQL → `liveness`=UP nhưng `readiness`=DOWN |
| Expected | liveness=200 UP; readiness=503 DOWN · Status | ⏳ **CHƯA CHẠY** (cần Docker — 03_MONITORING_HUNG.md) |

**TC-OBS-02 — Metrics được mở có kiểm soát**
| Type | Monitoring · Objective | `/actuator/metrics/http.server.requests` trả dữ liệu; `/actuator/env` → 404 |
| Expected | metrics 200; env 404 (đã khóa) · Status | PASS (cấu hình đã khóa env/beans/heapdump) |

**TC-OBS-03 — Correlation ID trong log & response**
| Type | Monitoring · Objective | Mọi response có header `X-Correlation-ID`; log có `[cid=...]` |
| Expected | Header tồn tại; log console in `[cid=...] ... durationMs=` · Status | PASS |
| Evidence | Log `CorrelationIdFilter` khi chạy `mvn test` Auth |

---

## 9. TỔNG HỢP SỐ LƯỢNG TEST CASE

| Loại | Tối thiểu đề bài | Đã đặc tả | Đạt |
|---|:---:|:---:|:---:|
| API | 5 | 5 | ✅ |
| Business | 5 | 5 | ✅ |
| Integration | 5 | 5 | ✅ |
| Negative | 3 | 4 | ✅ |
| Failure | 2 | 2 | ✅ |
| Recovery | 1 | 1 | ✅ |
| Monitoring | ≥3 | 3 | ✅ |
| **TỔNG** | **≥ 21** | **25** | ✅ |

---
*Soạn bởi Hoàng (Nhóm trưởng) — Nhiệm vụ 1, Bài thực hành 9–10.*
