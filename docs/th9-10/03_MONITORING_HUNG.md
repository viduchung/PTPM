# 📊 BÁO CÁO GIÁM SÁT DỊCH VỤ & HIỆU NĂNG (NHIỆM VỤ 3)
## BÀI THỰC HÀNH 9–10 — HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN (PITCHOS)

> **Người phụ trách:** HÙNG (Phối hợp cấu hình Actuator/Filter cùng Hoàng, Linh, Nhật)  
> **Phạm vi đáp ứng:** Mục tiêu **MT2** (Giám sát dịch vụ), **Nhiệm vụ 3** (Mục 8.1.3) và **Kịch bản 7** (Correlation ID xuyên dịch vụ)  
> **Script tự động đi kèm:** [check-health.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/check-health.bat), [test-performance.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/test-performance.bat), [check-db-integrity.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/check-db-integrity.bat)

---

## 1. CHÍNH SÁCH CẤU HÌNH SPRING BOOT ACTUATOR CHUẨN TH9–10

Theo yêu cầu của Mục 2.2 (Phần B — Service Monitoring), nhóm thiết kế cấu hình Actuator theo **3 nguyên tắc bắt buộc**:

1. **Không mở toàn bộ endpoint bừa bãi:** Chỉ mở `health,info,metrics` và giữ `management.endpoint.health.show-details=never`. Các endpoint nhạy cảm như `/actuator/env`, `/actuator/heapdump`, `/actuator/beans`, `/actuator/shutdown` bị khóa hoàn toàn (trả `404`), ngăn lộ mật khẩu MySQL và `JWT_SECRET`.
2. **Phân tách thực chất `liveness` và `readiness` (không cấu hình giống hệt nhau):**
   - `/actuator/health/liveness` (`include=livenessState`): Chỉ kiểm tra tiến trình JVM và ứng dụng Spring Boot còn sống. Nếu mất kết nối MySQL, container **không bị kill/restart vô ích** vì lỗi nằm ở CSDL bên ngoài.
   - `/actuator/health/readiness` (`include=readinessState,db`): Chỉ báo `UP` khi ứng dụng sẵn sàng **VÀ** kết nối tới MySQL tương ứng (`mysql-auth` / `mysql-pitch` / `mysql-booking`) thông suốt. Khi dừng `mysql-pitch`, `readiness` của Pitch Service lập tức chuyển `503 DOWN` trong khi `liveness` vẫn `200 UP`.
   - *(Riêng `pitchos-service-registry` là Eureka Server không kết nối MySQL nên `readiness` phản ánh `readinessState`.)*
3. **Bảo vệ dữ liệu nhạy cảm trong log:** Pattern log chỉ in timestamp, thread, level, `[cid=%X{correlationId:-none}]`, logger và sự kiện nghiệp vụ + thời gian xử lý (ms); tuyệt đối không log `password`, `Authorization: Bearer ...` hay số điện thoại khách hàng.

---

## 2. KẾT QUẢ KIỂM TRA HEALTH PROBES & BẢO MẬT ACTUATOR

### Lệnh thực thi thu minh chứng:
```bat
.\scripts\check-health.bat --no-pause
```

### Bảng đối chiếu trạng thái Liveness vs. Readiness (Điền kết quả chạy thực tế sau khi bật Docker & merge nhánh)

| Dịch vụ (Port) | `/actuator/health` | `/actuator/health/liveness` | `/actuator/health/readiness` | `/actuator/metrics/http.server.requests` | `/actuator/env` (Bảo mật) |
|---|:---:|:---:|:---:|:---:|:---:|
| **Trạng thái 1 — Baseline KT2 (TRƯỚC cải tiến)** | | | | | |
| Registry (`8761`) | `200 UP` | `404` *(chưa bật)* | `404` *(chưa bật)* | `404` *(chưa bật)* | `404` *(an toàn)* |
| Auth (`8081`) | `200 UP` | `404` | `404` | `404` | `404` |
| Pitch-1 (`8082`) | `200 UP` | `404` | `404` | `404` | `404` |
| Pitch-2 (`8084`) | `200 UP` | `404` | `404` | `404` | `404` |
| Booking (`8083`) | `200 UP` | `404` | `404` | `404` | `404` |
| **Trạng thái 2 — TH9–10 Bình thường (SAU cải tiến)** | | | | | |
| Registry (`8761`) | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy: 404]` |
| Auth (`8081`) | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy: 404]` |
| Pitch-1 (`8082`) | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy: 404]` |
| Pitch-2 (`8084`) | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy: 404]` |
| Booking (`8083`) | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy: 404]` |
| **Trạng thái 3 — Khi dừng `mysql-pitch` (Chứng minh `liveness ≠ readiness`)** | | | | | |
| Pitch-1 (`8082`) | `[Kỳ vọng: 503 DOWN]` | **`[Kỳ vọng: 200 UP]`** | **`[Kỳ vọng: 503 DOWN]`** | `[Chờ chạy]` | `404` |
| Pitch-2 (`8084`) | `[Kỳ vọng: 503 DOWN]` | **`[Kỳ vọng: 200 UP]`** | **`[Kỳ vọng: 503 DOWN]`** | `[Chờ chạy]` | `404` |

> 📌 **Ảnh minh chứng cần lưu:** `docs/th9-10/evidence/TC-OBS-01_health_probes_normal.png` và `docs/th9-10/evidence/TC-OBS-02_liveness_vs_readiness_db_down.png`.

---

## 3. GIÁM SÁT HIỆU NĂNG (PERFORMANCE MONITORING — ≥ 20 REQUESTS)

### Lệnh thực thi thu minh chứng:
```bat
REM 1. Đo 20 requests xuyên Consumer -> LoadBalancer -> 2 Instance Provider:
.\scripts\test-performance.bat -Count 20 -Url http://localhost:8083/api/v1/bookings/pitch-instance --no-pause

REM 2. Đo 20 requests trực tiếp API đọc sân của Provider:
.\scripts\test-performance.bat -Count 20 -Url http://localhost:8082/api/v1/pitches/1 --no-pause
```

### Bảng tổng hợp kết quả đo hiệu năng (Điền số liệu thật từ output script)

| Đợt đo | Endpoint mục tiêu | Số request | Thành công / Lỗi | Min (ms) | Avg (ms) | P95 (ms) | Max (ms) | Request chậm (≥1000ms) | Phân bổ Instance (`pitch-1` / `pitch-2`) |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Bình thường (TH9–10) | `GET /api/v1/bookings/pitch-instance` | 20 | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` |
| Bình thường (Provider) | `GET /api/v1/pitches/1` | 20 | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `[Chờ đo]` | `pitch-instance-1` |
| Kịch bản 4 (Delay 5s) | `POST /api/v1/bookings` (phối hợp Linh/Nhật) | 3 | `0 / 3 (503)` | `[~3000]` | `[~3000]` | `[~3000]` | `[~3000]` | `3 [SLOW]` | Bị cắt bởi `read-timeout=3000ms` |

### Chỉ số trích xuất từ `/actuator/metrics/http.server.requests`
```text
[Dán kết quả thực tế từ .\scripts\check-health.bat phần metrics: count=..., totalTime=...s, max=...s]
```

---

## 4. THEO DÕI LUỒNG GIAO TIẾP BẰNG CORRELATION ID (KỊCH BẢN 7)

### Lệnh gửi request mẫu & đối chiếu log 2 dịch vụ:
```powershell
# Bước 1: Gửi request qua Booking Service có đính kèm X-Correlation-ID (hoặc để Booking tự sinh)
curl.exe -i -H "X-Correlation-ID: trace-pitchos-2026-01" http://localhost:8083/api/v1/bookings/pitch-instance

# Bước 2: Đối chiếu log đồng thời trên Consumer (Booking) và Provider (Pitch-1 / Pitch-2)
docker compose logs pitchos-booking-service | Select-String "trace-pitchos-2026-01"
docker compose logs pitchos-pitch-service-1 pitchos-pitch-service-2 | Select-String "trace-pitchos-2026-01"
```

### Bảng truy vết chuỗi giao tiếp theo cùng một `X-Correlation-ID`
| Thứ tự | Container / Dịch vụ | Mã `[cid=...]` | Sự kiện trong log | Thời gian xử lý (ms) |
|:---:|---|---|---|---|
| 1 | `pitchos-booking-service` | `trace-pitchos-2026-01` | Nhận request từ Client, gắn MDC, Feign đính kèm header `X-Correlation-ID` | `[Chờ dán log]` |
| 2 | `pitchos-pitch-service-1` (hoặc `-2`) | `trace-pitchos-2026-01` | Nhận request từ Feign, truy vấn `pitchos_pitch_db`, trả `PitchResponse` kèm `instanceId` | `[Chờ dán log]` |
| 3 | `pitchos-booking-service` | `trace-pitchos-2026-01` | Nhận kết quả Provider, hoàn tất xử lý, trả response kèm header `X-Correlation-ID` | `[Chờ dán log]` |

> 📌 **Ảnh minh chứng cần lưu:** `docs/th9-10/evidence/TC-OBS-03_correlation_id_2_services.png`.

---

## 5. BẢNG PHÂN TÍCH LOG CỦA ≥ 2 KỊCH BẢN LỖI

| STT | Kịch bản lỗi | Mã `X-Correlation-ID` | HTTP Status | Tóm tắt dòng log phía Booking (Consumer) | Tóm tắt dòng log phía Pitch (Provider) | Nguyên nhân gốc (Root Cause) | Ảnh hưởng & Kiểm soát nghiệp vụ |
|:---:|---|---|:---:|---|---|---|---|
| 1 | **Lỗi nghiệp vụ từ Provider (KB2):** Đặt sân ID `9999` không tồn tại hoặc sân đang `bao_tri` | `[Chờ dán cid]` | `404` / `400` | `[cid=...] CustomErrorDecoder bắt 404 từ pitchos-pitch-service -> GlobalExceptionHandler trả 404` | `[cid=...] ResourceNotFoundException: Pitch id=9999 not found` | Dữ liệu đầu vào tham chiếu sân không hợp lệ hoặc sân đang bảo trì | Booking từ chối tạo đơn ngay, bảng `bookings` không sinh bản ghi rác (`0` dòng mới) |
| 2 | **Lỗi hạ tầng / Timeout (KB3 & KB4):** Dừng cả 2 Pitch hoặc bật delay `5000ms` > `read-timeout=3000ms` | `[Chờ dán cid]` | `503` | `[cid=...] RetryableException / Read timed out executing GET http://pitchos-pitch-service/... -> 503 Service Unavailable` | Không có log (nếu dừng container) hoặc `[TEST-ONLY DELAY] 5000ms` (KB4) | Provider không khả dụng trên Eureka hoặc vượt ngưỡng timeout `3000ms` | Booking giải phóng luồng kịp thời (chống Cascading Failure), dữ liệu `bookings` nguyên vẹn |

---

## 6. DANH MỤC TEST CASES GIÁM SÁT (MẪU 14 TRƯỜNG — GỬI HOÀNG TỔNG HỢP)

| Trường | `TC-OBS-01` | `TC-OBS-02` | `TC-OBS-03` | `TC-OBS-04` |
|---|---|---|---|---|
| **Test Case ID** | `TC-OBS-01` | `TC-OBS-02` | `TC-OBS-03` | `TC-OBS-04` |
| **Test Case Name** | Kiểm tra Health Probes, Metrics & Khóa endpoint nhạy cảm | Phân tách `liveness` và `readiness` khi dừng `mysql-pitch` | Truy vết `X-Correlation-ID` xuyên Booking → Pitch (KB7) | Đo hiệu năng & phân bổ tải 20 requests liên tiếp |
| **Test Type** | Monitoring | Monitoring / Failure | Monitoring / Integration | Monitoring / Performance |
| **Objective** | Xác minh 5 service mở đúng `health,liveness,readiness,metrics` và chặn `/actuator/env` | Chứng minh `liveness` ≠ `readiness` khi CSDL gặp sự cố | Xác minh cùng 1 `X-Correlation-ID` xuất hiện ở log Booking và Pitch | Đo thời gian phản hồi Min/Avg/P95/Max và xác minh 2 instance Pitch đều xử lý tải |
| **Preconditions** | 8 container Docker Compose đang chạy `healthy` | 8 container chạy `healthy` | 8 container chạy `healthy`, đã merge `CorrelationIdFilter` + Feign Interceptor | 8 container chạy `healthy`, delay test-only đang `false` |
| **Input Data** | `GET /actuator/health`, `/liveness`, `/readiness`, `/metrics/http.server.requests`, `/env` | `docker compose stop mysql-pitch` | Header `X-Correlation-ID: trace-pitchos-2026-01` | 20 requests `GET /api/v1/bookings/pitch-instance` |
| **Steps** | Chạy `.\scripts\check-health.bat` | 1. Dừng `mysql-pitch`<br>2. Gọi `liveness` và `readiness` trên `8082`/`8084`<br>3. Bật lại `mysql-pitch` | 1. Gửi request tới Booking kèm `X-Correlation-ID`<br>2. Lọc log 2 container theo ID này | Chạy `.\scripts\test-performance.bat -Count 20` |
| **Expected Result** | Probes & metrics trả `200`; `/actuator/env` trả `404` | `liveness` = `200 UP`; `readiness` = `503 DOWN`; bật lại DB → `readiness` về `200 UP` | Response có `X-Correlation-ID`; cả log Booking và Pitch cùng in `[cid=trace-pitchos-2026-01]` | 20/20 request trả `200`, 0 request chậm, tải chia đều cho `pitch-instance-1` và `pitch-instance-2` |
| **Actual Result** | `[Chờ chạy sau khi merge]` | `[Chờ chạy sau khi merge]` | `[Chờ chạy sau khi merge]` | `[Chờ chạy sau khi merge]` |
| **HTTP Status** | `200` / `404` | `200` (`liveness`) / `503` (`readiness`) | `200` / `201` | `200` (20/20) |
| **Execution Status** | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| **Evidence** | `evidence/TC-OBS-01_*.png` | `evidence/TC-OBS-02_*.png` | `evidence/TC-OBS-03_*.png` | `evidence/TC-OBS-04_*.png` |
| **Analysis** | Không mở quá mức Actuator giúp loại bỏ nguy cơ rò rỉ `JWT_SECRET` & mật khẩu DB | Tách probe giúp Orchestrator biết dịch vụ chưa sẵn sàng mà không restart container vô ích | Rút ngắn thời gian tìm nguyên nhân lỗi liên dịch vụ từ vài phút xuống vài giây | Xác nhận hiệu năng ổn định và cân bằng tải hoạt động đúng giữa 2 instance Provider |
| **Improvement** | Đã nâng cấp từ KT2 (chỉ có `health,info`) lên `liveness`/`readiness`/`metrics` | Khắc phục hạn chế dùng chung 1 endpoint `/actuator/health` ở KT2 | Đã bổ sung `X-Correlation-ID` xuyên dịch vụ (Cải tiến 2) | Kết hợp metric `http.server.requests` để phát hiện sớm request chậm (KB4) |
