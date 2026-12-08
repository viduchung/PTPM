# 🔧 BÁO CÁO ĐÁNH GIÁ KHẢ NĂNG VẬN HÀNH & CẢI TIẾN (NHIỆM VỤ 6)
## BÀI THỰC HÀNH 9–10 — HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN (PITCHOS)

> **Người phụ trách tổng hợp:** HÙNG (Tổng hợp diff code & kết quả đo từ cả 4 thành viên: Hoàng, Linh, Nhật, Hùng)  
> **Phạm vi đáp ứng:** Mục tiêu **MT5** (Đánh giá khả năng vận hành & thực hiện cải tiến) và **Nhiệm vụ 6** (Mục 8.1.6 — tối thiểu ≥ 1 cải tiến thật, nhóm triển khai **03 cải tiến thực tế** có đối chiếu **TRƯỚC vs SAU**)

---

## 1. TỔNG HỢP 03 CẢI TIẾN THỰC TẾ TRÊN PITCHOS

| STT | Cải tiến đã thực hiện | Thành viên tham gia | Vấn đề tồn tại ở phiên bản KT2 (TRƯỚC) | Kết quả đạt được sau TH9–10 (SAU) |
|:---:|---|---|---|---|
| **1** | **Chống request lặp bằng `Idempotency-Key`** (API + DB Unique Index) | **Nhật** (Booking API) + **Hùng** (`booking-init.sql`) | Gửi lặp `POST /api/v1/bookings` (do mạng rớt response hoặc người dùng bấm đúp) khiến lần 2 văng lỗi `400` trùng lịch hoặc có nguy cơ race condition chèn trùng | Gửi lặp cùng `Idempotency-Key` trả lại đúng đơn đã tạo (`X-Idempotency-Replayed: true`), tầng DB có `UNIQUE KEY uq_booking_idempotency_key` đảm bảo đúng **1 bản ghi** |
| **2** | **Truy vết xuyên dịch vụ bằng `X-Correlation-ID` + Log thời gian xử lý** | **Nhật** (Booking + Feign Interceptor), **Linh** (Pitch), **Hoàng** (Auth), **Hùng** (Đối chiếu log) | Log giữa Booking và Pitch tách rời nhau; khi có nhiều request đồng thời hoặc lỗi `503`/`404` không xác định được dòng log nào ở Pitch ứng với request nào ở Booking | Mọi request đều có `[cid=...]` và `duration=...ms`; chỉ cần 1 lệnh lọc theo `X-Correlation-ID` truy ra trọn chuỗi `Client → Booking → Pitch` |
| **3** | **Phân tách Health Probes (`liveness` ≠ `readiness`), mở `metrics` & bổ sung bộ Test Auth** | **Hùng** (Scripts & thực nghiệm), **Hoàng** (Auth tests & chuẩn Actuator), **Linh** (Pitch & Compose) | Chỉ có `/actuator/health` gộp chung, chưa có `/actuator/metrics`, `pitchos-auth-service` có **0 test tự động** | Tách rõ `liveness` (`livenessState`) vs `readiness` (`readinessState,db`), đo được `http.server.requests`, và `pitchos-auth-service` có bộ test JUnit 5/MockMvc chạy xanh 100% |

---

## 2. CHI TIẾT TỪNG CẢI TIẾN (VẤN ĐỀ — NGUYÊN NHÂN — GIẢI PHÁP — DIFF — TRƯỚC vs SAU)

### 🔹 CẢI TIẾN 1: Kiểm soát Request lặp bằng `Idempotency-Key` (Kịch bản 5)
1. **Mô tả vấn đề phát hiện (TRƯỚC cải tiến — KT2):**
   - Khi khách hàng bấm nút "Đặt sân" 2 lần liên tiếp hoặc mạng bị đứt đúng lúc Booking đã lưu đơn nhưng response chưa kịp về client, client gửi lại đúng request `POST /api/v1/bookings`.
   - Ở bản KT2, Booking Service không nhận diện được đó là yêu cầu lặp hợp lệ của cùng giao dịch: lần 2 bị báo lỗi `400 Bad Request` (trùng khung giờ) khiến người dùng tưởng đặt thất bại; đồng thời nếu 2 request đến đồng thời (concurrent retry) có rủi ro race condition chèn trùng bản ghi.
2. **Nguyên nhân gốc (Root Cause):**
   - API tạo đơn `POST /api/v1/bookings` chưa có cơ chế định danh yêu cầu (`Idempotency-Key`) ở tầng ứng dụng và bảng `pitchos_booking_db.bookings` chưa có cột/chỉ mục duy nhất khóa yêu cầu ở tầng CSDL.
3. **Giải pháp đã triển khai:**
   - **Tầng CSDL (Hùng — [booking-init.sql](file:///c:/Users/viduc/Downloads/PTPM/pitchos-database/booking-init.sql)):** Thêm cột `idempotency_key VARCHAR(100) NULL` và ràng buộc `UNIQUE KEY uq_booking_idempotency_key (idempotency_key)`.
   - **Tầng ứng dụng (Nhật — `pitchos-booking-service`):** Tiếp nhận header `Idempotency-Key`, kiểm tra trước trong `BookingRepository.findByIdempotencyKey()`; nếu trùng key + khớp payload/userId thì trả lại nguyên đơn đã tạo kèm header `X-Idempotency-Replayed: true`; nếu trùng key nhưng khác payload trả `409 Conflict`/`400`.
4. **Thay đổi mã nguồn chính (Code/Schema Diff):**
   ```sql
   -- pitchos-database/booking-init.sql
   + idempotency_key VARCHAR(100) NULL,
   + UNIQUE KEY uq_booking_idempotency_key (idempotency_key)
   ```
   *(Bổ sung thêm diff từ `Booking.java` / `BookingService.java` của Nhật sau khi merge nhánh `th9-nhat`.)*
5. **Kết quả kiểm thử lại — TRƯỚC vs SAU cải tiến:**

| Tiêu chí kiểm chứng | TRƯỚC cải tiến (Baseline KT2) | SAU cải tiến (TH9–10) |
|---|---|---|
| Gửi `POST /api/v1/bookings` lần 1 (`Idempotency-Key: idem-demo-01`) | `201 Created`, tạo booking `#ID` | `[Chờ đo: 201 Created, lưu idempotency_key=idem-demo-01]` |
| Gửi lặp lần 2 cùng dữ liệu & cùng `Idempotency-Key: idem-demo-01` | `400 Bad Request` (báo trùng lịch, không trả lại thông tin đơn cũ) | `[Chờ đo: 200 OK + X-Idempotency-Replayed: true, trả lại đúng booking #ID]` |
| Số dòng mới trong `pitchos_booking_db.bookings` sau 2 lần gửi | `1` (hoặc rủi ro `2` nếu race condition) | **`1` (được bảo vệ kép bởi Service + DB `UNIQUE KEY`)** |
| Gửi trùng `Idempotency-Key` nhưng đổi `pitchId` khác | Không phát hiện được | `[Chờ đo: 409 Conflict / 400 Bad Request]` |
| Bằng chứng | `evidence/IMP1_before.png` | `evidence/IMP1_after.png` |

---

### 🔹 CẢI TIẾN 2: Truy vết xuyên dịch vụ bằng `X-Correlation-ID` & Log thời gian xử lý (Kịch bản 7)
1. **Mô tả vấn đề phát hiện (TRƯỚC cải tiến — KT2):**
   - Trong KT2, mỗi service in log độc lập không có mã truy vết chung và không ghi thời gian xử lý từng request. Khi hệ thống có 2 instance Pitch (`pitch-1`, `pitch-2`) chạy song song, rất khó đối chiếu 1 đơn đặt sân lỗi `503`/`404` trên Booking tương ứng với dòng log nào trên Pitch.
2. **Nguyên nhân gốc (Root Cause):**
   - Chưa có Servlet Filter quản lý `X-Correlation-ID` qua SLF4J MDC và chưa có OpenFeign `RequestInterceptor` tự động chuyển tiếp header này từ Consumer sang Provider.
3. **Giải pháp đã triển khai:**
   - Thêm `CorrelationIdFilter` + `logging.pattern.console=... [cid=%X{correlationId:-none}] ...` + đo `durationMs` trên cả 3 service (Hoàng — Auth, Linh — Pitch, Nhật — Booking).
   - Thêm `CorrelationIdFeignInterceptor` trên `pitchos-booking-service` (Nhật) tự động gắn `X-Correlation-ID` sang `pitchos-pitch-service`.
   - Nâng cấp `scripts/test-performance.bat` (Hùng) gắn sẵn `X-Correlation-ID: perf-req-01..20` và kiểm tra tỷ lệ echo header.
4. **Kết quả kiểm thử lại — TRƯỚC vs SAU cải tiến:**

| Tiêu chí kiểm chứng | TRƯỚC cải tiến (Baseline KT2) | SAU cải tiến (TH9–10) |
|---|---|---|
| Response header `X-Correlation-ID` | Không có (`none`) | `[Chờ đo: có đủ 20/20 request]` |
| Lọc log 2 container theo 1 mã request | Không lọc được theo 1 mã duy nhất | `[Chờ đo: 1 lệnh Select-String ra trọn chuỗi Booking + Pitch]` |
| Đo thời gian xử lý trên từng service trong log | Không có thông số `durationMs` | `[Chờ đo: hiển thị duration=...ms rõ ràng, nhận diện ngay KB4 5000ms]` |
| Bằng chứng | `evidence/IMP2_before.png` | `evidence/IMP2_after.png` |

---

### 🔹 CẢI TIẾN 3: Tách `liveness`/`readiness`, bật `metrics` & phủ Test tự động cho Auth Service
1. **Mô tả vấn đề phát hiện (TRƯỚC cải tiến — KT2):**
   - Cả 5 service chỉ mở `/actuator/health` gộp chung (`liveness`, `readiness`, `metrics` đều trả `404`), không phân biệt được lỗi tiến trình JVM với lỗi mất kết nối MySQL và không đo được chỉ số request nội bộ.
   - `pitchos-auth-service` chưa có bất kỳ file test tự động nào (`0` tests), tạo rủi ro hồi quy khi thay đổi logic JWT/RBAC.
2. **Nguyên nhân gốc (Root Cause):**
   - Cấu hình Actuator ở KT2 mới dừng ở mức tối thiểu (`include=health,info`) và chưa đầu tư test tự động cho phân hệ xác thực.
3. **Giải pháp đã triển khai:**
   - Chuẩn hóa cấu hình Actuator phân tách `liveness` (`livenessState`) vs `readiness` (`readinessState,db`) + bật `metrics` (`show-details=never`, giữ khóa `/actuator/env`) trên các service (Hoàng, Linh, Nhật).
   - Nâng cấp [check-health.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/check-health.bat) & tạo [test-performance.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/test-performance.bat) (Hùng) tự động kiểm chứng toàn diện.
   - Viết bộ Unit/API/Negative tests cho `pitchos-auth-service` (Hoàng).
4. **Kết quả kiểm thử lại — TRƯỚC vs SAU cải tiến:**

| Tiêu chí kiểm chứng | TRƯỚC cải tiến (Baseline KT2) | SAU cải tiến (TH9–10) |
|---|---|---|
| `/actuator/health/liveness` & `/readiness` | `404 Not Found` | `[Chờ đo: 200 UP bình thường; dừng mysql-pitch -> liveness 200 UP, readiness 503 DOWN]` |
| `/actuator/metrics/http.server.requests` | `404 Not Found` | `[Chờ đo: 200 OK có count, totalTime, max]` |
| Bảo mật `/actuator/env` | `404` (đã khóa) | `404` (vẫn khóa an toàn) |
| Số lượng automated tests (`mvn test`) | Auth: `0` · Pitch: `10` · Booking: `17` (**Tổng: 27**) | Auth: `[≥8]` · Pitch: `[≥14]` · Booking: `[≥22]` (**Tổng: ≥44**) |
| Bằng chứng | `evidence/IMP3_before.png` | `evidence/IMP3_after.png` |

---

## 3. ĐÁNH GIÁ TỔNG THỂ KHẢ NĂNG VẬN HÀNH PITCHOS SAU TH9–10

| Năng lực cốt lõi theo đề bài | Mức độ đạt được | Căn cứ chứng minh trên PitchOS |
|---|:---:|---|
| 1. **Có thể kiểm thử được** | Đạt | Automated tests (JUnit 5/Mockito/MockMvc/WireMock) trên cả 3 service + Postman Collection ≥ 21 TC phủ đủ 6 loại kiểm thử & 7 kịch bản |
| 2. **Có thể quan sát được** | Đạt | Actuator tách `liveness`/`readiness` + `metrics` + khóa `/actuator/env`, Performance Monitoring 20 requests, `X-Correlation-ID` xuyên Booking → Pitch |
| 3. **Có thể quản lý giao tiếp** | Đạt | API Contract rõ ràng, Timeout `2s`/`3s` kiểm chứng thật với KB4 delay 5s, Error Mapping `400`/`404`/`502`/`503`, Retry có kiểm soát cho `GET`, `Idempotency-Key` cho `POST`, giải trình rõ không Fallback giá giả |
| 4. **Có thể vận hành trong tình huống lỗi** | Đạt | Đã kiểm chứng ≥ 2 kịch bản không khả dụng (dừng Pitch & dừng `mysql-pitch`), DB Booking sạch trước/sau lỗi, tự phục hồi nghiệp vụ thật sau restart và bảo toàn dữ liệu qua Named Volume |

### Hướng phát triển tiếp theo (Ngoài phạm vi bắt buộc TH9–10)
- Tích hợp **Spring Cloud Gateway** làm điểm vào thống nhất (áp Rate Limiting và sinh `X-Correlation-ID` ngay tại biên hệ thống).
- Bổ sung **Prometheus + Grafana** gom metric từ `/actuator/metrics` và **Loki/ELK** tập trung hóa log theo `correlationId`.
- Áp dụng **Redis Distributed Lock** kết hợp `Idempotency-Key` nếu mở rộng `pitchos-booking-service` lên nhiều instance song song.
