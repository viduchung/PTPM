# BẢNG HỢP ĐỒNG API (API CONTRACT) — HỆ THỐNG PITCHOS
**Học phần:** Phát triển phần mềm Hướng dịch vụ (SOA / Microservices)  
**Người biên soạn:** NHẬT (phụ trách `pitchos-booking-service` và tích hợp liên dịch vụ)  
**Phiên bản:** Bài thực hành 9–10 (TH9–10) — bổ sung `X-Correlation-ID`, `Idempotency-Key`, Retry có kiểm soát, Circuit Breaker, Liveness/Readiness/Metrics (bản KT2 giữ nguyên, chỉ thêm mới)

---

## 0. QUY ƯỚC CHUNG

| Hạng mục | Quy ước |
|---|---|
| Kiểu dữ liệu trao đổi | `application/json; charset=UTF-8` |
| Xác thực | `Authorization: Bearer <JWT>` ký HS256, claim gồm `sub`, `userId`, `role`, `fullName`, `iat`, `exp` |
| Vai trò (role) | `user` (khách hàng), `chusan` (chủ sân), `admin` (quản trị) |
| Định dạng thời gian | `yyyy-MM-ddTHH:mm:ss` (giờ Việt Nam, `Asia/Ho_Chi_Minh`) |
| Định dạng lỗi thống nhất | `{ "timestamp", "status", "error", "message" }` |
| Liên kết dữ liệu giữa các DB | Logical ID (`userId`, `pitchId` kiểu `BIGINT`), không có khóa ngoại vật lý xuyên CSDL |
| Truy vết (TH9–10) | Header `X-Correlation-ID` trên mọi request/response của cả 3 service (chi tiết mục 0.1) |
| Chống request lặp (TH9–10) | Header `Idempotency-Key` cho `POST /api/v1/bookings` (chi tiết mục 6) |

### 0.1. Các header quy ước TH9–10

| Header | Chiều | Service áp dụng | Quy tắc |
|---|---|---|---|
| `X-Correlation-ID` | Request → | Auth, Pitch, Booking | Tùy chọn. Client gửi để tự truy vết. Booking chỉ nhận giá trị gồm chữ, số, `.` `_` `-`, dài 1–100 ký tự; giá trị khác bị thay bằng UUID mới (chống chèn dòng log giả). |
| `X-Correlation-ID` | ← Response | Auth, Pitch, Booking | Luôn có. Bằng giá trị client gửi, hoặc UUID do service tự sinh. Có cả khi bị `401`/`403`. |
| `X-Correlation-ID` | Booking → Pitch | Feign (`CorrelationIdFeignInterceptor`) | Booking chuyển tiếp **đúng** cid của request gốc sang Pitch, nên log 2 service khớp `[cid=...]`. |
| `Idempotency-Key` | Request → | Booking: `POST /api/v1/bookings` | Tùy chọn (client cũ không gửi vẫn chạy). Gồm chữ, số, `.` `_` `:` `-`, dài 1–100 ký tự (khớp cột `idempotency_key VARCHAR(100)`); sai định dạng → `400`. |
| `X-Idempotency-Replayed` | ← Response | Booking: `POST /api/v1/bookings` | Chỉ xuất hiện (giá trị `true`) khi Booking trả lại đơn đã tạo trước đó với cùng `Idempotency-Key`, kèm `200 OK`. |

**Định dạng log chung** (cả 3 service): `%d{yyyy-MM-dd HH:mm:ss.SSS} [%thread] %-5level [cid=%X{correlationId:-none}] %logger{36} - %msg%n`. Mỗi request có thêm 1 dòng `METHOD URI -> status=... duration=...ms`. Không ghi mật khẩu, token JWT hay `jwt.secret` ra log.

**Cổng dịch vụ (ánh xạ ra máy chủ):** Eureka `8761` · Auth `8081` · Pitch `8082` và `8084` (2 instance) · Booking `8083`.

---

## 1. AUTH SERVICE (PROVIDER — `pitchos-auth-service`, cổng 8081)

| # | Method | Đường dẫn | Quyền | Body request | Phản hồi thành công | Mã lỗi |
|:-:|---|---|---|---|---|---|
| 1 | `POST` | `/api/v1/auth/register` | Công khai | `{username, email, password, fullName, phone}` | `201 Created` + `UserResponse` | `400` dữ liệu sai hoặc trùng tài khoản |
| 2 | `POST` | `/api/v1/auth/login` | Công khai | `{username, password}` | `200 OK` + `{accessToken, tokenType, expiresIn, userId, username, fullName, role}` | `400` thiếu trường · `401` sai tài khoản/mật khẩu |
| 3 | `GET` | `/actuator/health` | Công khai | — | `200 OK` + `{"status":"UP"}` | — |

**Tài khoản nạp sẵn phục vụ kiểm thử:** `user`, `chusan`, `admin` — mật khẩu `123456`.

---

## 2. PITCH SERVICE (PROVIDER — `pitchos-pitch-service`, cổng 8082 và 8084)

| # | Method | Đường dẫn | Quyền | Body request | Phản hồi thành công | Mã lỗi |
|:-:|---|---|---|---|---|---|
| 1 | `GET` | `/api/v1/pitches?pitchType=&status=` | Công khai | — | `200 OK` + danh sách `PitchResponse` | — |
| 2 | `GET` | `/api/v1/pitches/{id}` | Công khai | — | `200 OK` + `PitchResponse` | `404` không có sân |
| 3 | `POST` | `/api/v1/pitches` | `chusan`, `admin` | `CreatePitchRequest` | `201 Created` + `Location` | `400` · `401` · `403` |
| 4 | `PATCH` | `/api/v1/pitches/{id}/status` | `chusan`, `admin` | `{status}` | `200 OK` + `PitchResponse` | `400` · `401` · `403` · `404` |
| 5 | `GET` | `/api/v1/instance-info` | Công khai | — | `200 OK` + `{instanceId, port, host, ...}` | — |
| 6 | `GET` | `/actuator/health` | Công khai | — | `200 OK` + `{"status":"UP"}` | — |

> **Endpoint số 2 là hợp đồng quan trọng nhất đối với Booking Service.** Booking chỉ dùng 3 trường: `id`, `pricePerHour`, `status`.
>
> **Endpoint số 5 (`/api/v1/instance-info`)** do Linh triển khai trong KT2, dùng để chứng minh cân bằng tải giữa 2 instance. Booking Service gọi xuyên qua nó tại `GET /api/v1/bookings/pitch-instance`.

**Cấu trúc `PitchResponse` (phần Booking Service phụ thuộc):**

```json
{
  "id": 1,
  "name": "Sân Bóng Đại Học Thể Thao (Sân 5)",
  "pitchType": "san_5",
  "pricePerHour": 300000.00,
  "status": "hoat_dong"
}
```

**Cam kết hợp đồng từ phía Provider (Linh) với Consumer (Nhật):**

1. `pricePerHour` là số dương, đơn vị VNĐ/giờ, không bao giờ `null` với sân đang `hoat_dong`.
2. `status` chỉ nhận một trong hai giá trị: `hoat_dong` hoặc `bao_tri`.
3. Sân không tồn tại thì trả đúng `404`, không trả `200` với body rỗng.
4. Tên trường giữ nguyên `camelCase` như trên; đổi tên trường là **thay đổi phá vỡ hợp đồng** (breaking change) và phải thông báo trước cho cả nhóm.

---

## 3. BOOKING SERVICE (CONSUMER — `pitchos-booking-service`, cổng 8083)

### 3.1. Bảng tổng hợp endpoint

| # | Method | Đường dẫn | Quyền | Body request | Phản hồi thành công | Mã lỗi |
|:-:|---|---|---|---|---|---|
| 1 | `POST` | `/api/v1/bookings` | `user` | `{pitchId, startTime, endTime}` + header tùy chọn `Idempotency-Key` | `201 Created` + `BookingResponse`; gửi lặp cùng khóa → `200 OK` + `X-Idempotency-Replayed: true` | `400` · `401` · `403` · `404` · `409` · `502` · `503` |
| 2 | `GET` | `/api/v1/bookings/my-bookings` | `user` | — | `200 OK` + danh sách `BookingResponse` | `401` |
| 3 | `PATCH` | `/api/v1/bookings/{id}/status` | `chusan`, `admin` | `{status: "da_duyet" \| "tu_choi"}` | `200 OK` + `BookingResponse` | `400` · `401` · `403` · `404` |
| 4 | `GET` | `/api/v1/bookings/pitch-instance` | Công khai | — | `200 OK` + thông tin instance Pitch đang phục vụ | `503` khi hết instance Provider |
| 5 | `GET` | `/actuator/health` | Công khai | — | `200 OK` + `{"status":"UP"}` | `503` + `DOWN` |
| 6 | `GET` | `/actuator/health/liveness` | Công khai | — | `200 OK` + `{"status":"UP"}` (chỉ JVM còn sống, không phụ thuộc MySQL) | `503` |
| 7 | `GET` | `/actuator/health/readiness` | Công khai | — | `200 OK` + `{"status":"UP"}` (app sẵn sàng **và** `mysql-booking` kết nối được) | `503` + `DOWN` khi mất DB |
| 8 | `GET` | `/actuator/metrics`, `/actuator/metrics/{name}` | Công khai | — | `200 OK` (ví dụ `http.server.requests`, `jvm.memory.used`, `resilience4j.circuitbreaker.state`) | `404` tên metric không có |
| 9 | `GET` | `/actuator/info` | Công khai | — | `200 OK` | — |

> Các endpoint Actuator khác (`env`, `beans`, `heapdump`, `shutdown`...) **không được mở**. Gọi vào trả `401` (không token) hoặc `404`.

### 3.2. Chi tiết API đặt sân — `POST /api/v1/bookings`

**Request**

```http
POST /api/v1/bookings HTTP/1.1
Host: localhost:8083
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...

{
  "pitchId": 1,
  "startTime": "2027-05-01T18:00:00",
  "endTime": "2027-05-01T19:30:00"
}
```

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|:-:|---|
| `pitchId` | `Long` | ✔ | Phải tồn tại trên Pitch Service |
| `startTime` | `LocalDateTime` | ✔ | — |
| `endTime` | `LocalDateTime` | ✔ | Phải **sau** `startTime` |

> `userId` **không** nằm trong body mà được lấy từ JWT, tránh việc khách hàng đặt sân thay người khác.

**Header tùy chọn (TH9–10):**

```http
Idempotency-Key: kb5-1765260000000
X-Correlation-ID: trace-demo-001
```

**Response `201 Created`**

```json
{
  "id": 12,
  "userId": 3,
  "pitchId": 1,
  "startTime": "2027-05-01T18:00:00",
  "endTime": "2027-05-01T19:30:00",
  "totalPrice": 450000.00,
  "status": "cho_duyet",
  "createdAt": "2026-11-22T21:05:33"
}
```

Công thức tính tiền: `totalPrice = (số phút đặt / 60) × pricePerHour`, làm tròn `HALF_UP` 2 chữ số thập phân. Ví dụ: 90 phút × 300.000 đ/giờ = **450.000 đ**.

**Response `200 OK` khi gửi lặp cùng `Idempotency-Key` và cùng nội dung (TH9–10):**

```http
HTTP/1.1 200 OK
X-Idempotency-Replayed: true
X-Correlation-ID: trace-demo-001
```

Body giống hệt lần đầu (cùng `id`). Booking **không** gọi lại Pitch Service và **không** thêm bản ghi.

### 3.3. Bảng mã lỗi đầy đủ của API đặt sân

| Mã | `error` | Nguyên nhân | Nguồn phát sinh |
|:-:|---|---|---|
| `400` | Bad Request | Thiếu trường bắt buộc; `endTime` không sau `startTime`; sân đang `bao_tri`; khung giờ đã có người đặt; `Idempotency-Key` sai định dạng / dài quá 100 ký tự | Consumer (validation + nghiệp vụ) |
| `401` | Unauthorized | Không gửi token, token sai chữ ký hoặc đã hết hạn | Consumer (JWT filter) |
| `403` | Forbidden | Sai vai trò (token `chusan`/`admin` gọi API đặt sân) | Consumer (Spring Security) |
| `404` | Not Found | `pitchId` không tồn tại trên Provider | Provider trả 404 → `CustomErrorDecoder` (không retry) |
| `409` | Conflict | `Idempotency-Key` đã dùng cho yêu cầu khác (khác người đặt, khác `pitchId` / `startTime` / `endTime`) | Consumer (TH9–10) |
| `502` | Bad Gateway | Provider trả `200` nhưng `pricePerHour` `null` hoặc `<= 0` | Consumer kiểm tra dữ liệu Provider |
| `503` | Service Unavailable | Provider tắt hẳn (sau 1 lần thử lại), quá `read-timeout` 3s, Eureka không còn instance nào, hoặc Circuit Breaker `pitchService` đang mở | Feign / LoadBalancer / Resilience4j → `GlobalExceptionHandler` |

**Mẫu body lỗi (áp dụng cho mọi mã lỗi của Booking Service):**

```json
{
  "timestamp": "2026-11-22T21:00:00",
  "status": 502,
  "error": "Bad Gateway",
  "message": "Dữ liệu đơn giá từ Pitch Service không hợp lệ"
}
```

---

## 4. HỢP ĐỒNG TÍCH HỢP NỘI BỘ (CONSUMER → PROVIDER)

| Hạng mục | Giá trị |
|---|---|
| Consumer | `pitchos-booking-service` |
| Provider | `pitchos-pitch-service` (2 instance) |
| Cách định vị | Service ID trong danh bạ Eureka, **không dùng URL cứng** |
| Thư viện gọi | Spring Cloud OpenFeign + Spring Cloud LoadBalancer (Round-Robin) |
| Endpoint được gọi | `GET /api/v1/pitches/{id}` và `GET /api/v1/instance-info` |
| Timeout kết nối | `2000 ms` |
| Timeout đọc dữ liệu | `3000 ms` |
| Dữ liệu Consumer kiểm tra lại | `pricePerHour != null && pricePerHour > 0`; `status == "hoat_dong"` |
| Header truyền sang Provider (TH9–10) | `X-Correlation-ID` (lấy từ MDC của request gốc) |
| Retry (TH9–10) | Chỉ `GET /api/v1/pitches/{id}`, chỉ khi **không kết nối được** (Connection refused, connect timeout, không phân giải tên máy); tổng tối đa **2 lần gọi**, nghỉ `200 ms`. Không retry `404`/`400`/`502` và **không retry read-timeout**. |
| Circuit Breaker (TH9–10) | `pitchService`: cửa sổ 10s, tối thiểu 5 lời gọi, ≥ 50% lỗi hạ tầng → `OPEN` 15s → `HALF_OPEN` 2 lời gọi thử. `404` không tính là lỗi. |
| Fallback | **Không có.** Không trả giá sân mặc định hay dữ liệu cache cũ; Provider lỗi thì trả `503`. |
| Quy tắc tuyệt đối | Consumer **không** truy cập `pitchos_pitch_db`; mọi dữ liệu sân chỉ lấy qua API |

**Thời gian chờ tối đa của khách khi Provider lỗi (đã tính retry):**

| Tình huống | Số lần gọi Pitch | Thời gian tối đa |
|---|:-:|---|
| 1 instance tắt (Connection refused), instance còn lại sống | 2 | ~0,2 s + thời gian xử lý |
| Cả 2 instance tắt nhưng Eureka chưa xóa | 2 | ~0,2 s (refused trả về ngay) |
| Không kết nối được (connect timeout) | 2 | 2 × 2 s + 0,2 s = **4,2 s** |
| Provider chậm (read timeout) | 1 | **3 s** |
| Circuit Breaker đang mở | 0 | Gần như tức thì |

---

## 5. BIẾN MÔI TRƯỜNG LIÊN QUAN ĐẾN TÍCH HỢP

| Biến | Giá trị khi chạy Docker | Ý nghĩa |
|---|---|---|
| `EUREKA_URL` | `http://pitchos-service-registry:8761/eureka/` | Địa chỉ danh bạ. Trong container **không** được dùng `localhost` |
| `MYSQL_HOST` | `mysql-booking` | Tên container CSDL của Booking Service |
| `BOOKING_SERVICE_PORT` | `8083` | Cổng dịch vụ |
| `JWT_SECRET` | Khóa dùng chung toàn hệ thống | Giải mã và xác thực token do Auth Service cấp |
| `INSTANCE_ID` | Tùy chọn | Hậu tố `eureka.instance.instance-id`, phân biệt các instance |

| `PITCH_RETRY_MAX_ATTEMPTS` | Mặc định `2` | Tổng số lần gọi `GET /api/v1/pitches/{id}` khi lỗi kết nối (TH9–10) |
| `PITCH_RETRY_BACKOFF_MS` | Mặc định `200` | Thời gian nghỉ giữa 2 lần gọi (TH9–10) |

> ⚠️ Biến `PITCH_SERVICE_URL` của KT1 **đã bị loại bỏ hoàn toàn** khỏi `pitchos-booking-service`: Consumer không còn khái niệm "địa chỉ Provider", chỉ còn Service ID.

---

## 6. PHÂN LOẠI API CẦN / KHÔNG CẦN `Idempotency-Key` (TH9–10)

*Idempotent* nghĩa là gọi 1 lần hay gọi lặp nhiều lần thì kết quả trên hệ thống vẫn như nhau.

| API | Bản chất khi gọi lặp | Cần `Idempotency-Key`? | Lý do |
|---|---|:-:|---|
| `POST /api/v1/bookings` | **Không** idempotent: mỗi lần gọi tạo 1 đơn mới | **CẦN** | Khách bấm 2 lần, mạng chập chờn khiến client gửi lại → có thể sinh 2 đơn, trừ tiền 2 lần. Chặn trùng khung giờ chỉ là lớp nghiệp vụ, khách nhận `400` khó hiểu ở lần gửi lại. Có khóa thì lần gửi lại nhận đúng đơn cũ (`200`). |
| `GET /api/v1/pitches/{id}` | Idempotent tự nhiên (chỉ đọc) | Không | Không thay đổi dữ liệu. Vì vậy đây là lời gọi **duy nhất** được retry tự động. |
| `GET /api/v1/bookings/my-bookings`, `GET /api/v1/pitches` | Idempotent (chỉ đọc) | Không | Như trên. |
| `PATCH /api/v1/bookings/{id}/status` | Idempotent theo giá trị: đặt `da_duyet` 2 lần vẫn là `da_duyet` | Không | Gửi lặp không sinh bản ghi mới. Đơn đã `tu_choi` thì bị chặn đổi lại (`400`). |
| `PATCH /api/v1/pitches/{id}/status` | Idempotent theo giá trị | Không | Như trên. |
| `POST /api/v1/auth/login` | Không ghi dữ liệu nghiệp vụ, mỗi lần chỉ cấp 1 token mới | Không | Gửi lặp chỉ cấp thêm token hợp lệ, không gây hại dữ liệu. |
| `POST /api/v1/auth/register` | Không idempotent nhưng đã có ràng buộc `UNIQUE` `username`/`email` | Không bắt buộc | Lần gửi lặp bị `400` (tài khoản đã tồn tại), không tạo user trùng. |
| `POST /api/v1/pitches` | Không idempotent | Nên có (chưa làm) | Chủ sân gửi lặp sẽ tạo 2 sân trùng tên. Rủi ro thấp hơn đặt sân (không liên quan tiền khách), để lại làm cải tiến sau. |

**Hành vi chi tiết của `POST /api/v1/bookings` khi có `Idempotency-Key`:**

| Trạng thái khóa trong `bookings.idempotency_key` | Request mới | Kết quả |
|---|---|---|
| Chưa có | Bất kỳ | Đặt sân như bình thường, lưu kèm khóa → `201` |
| Đã có, cùng `userId` + `pitchId` + `startTime` + `endTime` | Gửi lặp đúng | `200` + `X-Idempotency-Replayed: true`, cùng `id`, không gọi Pitch |
| Đã có, khác người hoặc khác nội dung | Dùng lại khóa sai mục đích | `409 Conflict` (không trả đơn của người khác) |
| 2 request cùng khóa đến **đồng thời** | Cuộc đua ghi | Trong 1 instance: khóa theo sân xếp hàng, request sau thấy khóa → `200`. Nhiều instance: `UNIQUE uq_booking_idempotency_key` chặn bản ghi thứ 2 → đọc lại đơn đã lưu → `200`. Không bao giờ `500`. |
