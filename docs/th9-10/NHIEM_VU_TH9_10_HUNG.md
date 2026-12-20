# 🛡️ BẢNG NHIỆM VỤ CÁ NHÂN: HÙNG — BÀI THỰC HÀNH 9–10
## HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM HƯỚNG DỊCH VỤ (SOA / MICROSERVICES 2026)
### ĐỀ TÀI: HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN — PITCHOS

> **HỌ VÀ TÊN:** HÙNG  
> **VAI TRÒ:** Kỹ sư CSDL Phân tán, Giám sát Vận hành, Failure/Recovery Testing & Đánh giá Cải tiến  
> **VÙNG MÃ NGUỒN SỞ HỮU:** `pitchos-database/`, `scripts/`, `docs/th9-10/03_MONITORING_HUNG.md`, `docs/th9-10/05_FAILURE_RECOVERY_HUNG.md`, `docs/th9-10/06_IMPROVEMENT_HUNG.md`  
> **NHÁNH GIT LÀM VIỆC:** `th9-hung`  
> **THỜI HẠN THỰC HIỆN:** 02 tuần (Theo [KE_HOACH_TH9_10.md](file:///c:/Users/viduc/Downloads/PTPM/KE_HOACH_TH9_10.md))

---

## 🎯 1. TRỌNG TÂM NHIỆM VỤ CỦA HÙNG TRONG TH9–10

1. **Hỗ trợ tầng CSDL cho Idempotency (Kịch bản 5):** Bổ sung cột `idempotency_key` + `UNIQUE INDEX` vào `pitchos-database/booking-init.sql` và kiểm chứng toàn vẹn dữ liệu ở tầng DB cho mọi kịch bản lỗi/trùng.
2. **Chủ trì Nhiệm vụ 3 (Giám sát thực tế & Hiệu năng):** Nâng cấp bộ script trong `scripts/` để kiểm tra phân tách `liveness` vs `readiness`, trích xuất `/actuator/metrics`, chạy đo **Performance Monitoring (≥ 20 requests)**, đối chiếu log **`X-Correlation-ID` xuyên 2 container** (KB7) và lập **bảng phân tích log ≥ 2 kịch bản lỗi**.
3. **Chủ trì Nhiệm vụ 5 (Failure Testing & Recovery Testing — Kịch bản 3 & 6):** Thực thi **≥ 2 kịch bản dịch vụ phụ thuộc không khả dụng** (dừng Pitch & dừng MySQL), chứng minh trạng thái DB **TRƯỚC và SAU lỗi** không sinh bản ghi sai/rác, xác minh phục hồi nghiệp vụ thật sau restart.
4. **Chủ trì Nhiệm vụ 6 (Đánh giá & Cải tiến — MT5):** Ghi nhận hiện trạng **TRƯỚC cải tiến (Baseline KT2)** ngay Ngày 1–2, tổng hợp kết quả kiểm thử lại **SAU cải tiến (TH9–10)** cho **3 cải tiến thật của nhóm**.

---

## 💻 2. ĐẦU VIỆC MÃ NGUỒN & SCRIPT CHI TIẾT

### A. Nâng cấp CSDL `pitchos-database/booking-init.sql` (Phối hợp với Nhật)
- [ ] Cập nhật bảng `bookings` trong [booking-init.sql](file:///c:/Users/viduc/Downloads/PTPM/pitchos-database/booking-init.sql):
  ```sql
  idempotency_key VARCHAR(100) NULL,
  ...
  UNIQUE KEY uq_booking_idempotency_key (idempotency_key)
  ```
- [ ] Kiểm chứng chạy khởi tạo mới container `mysql-booking` (`docker compose down -v` khi test mới hoàn toàn ở môi trường dev rồi `up -d`) để đảm bảo schema tạo sạch không lỗi cú pháp SQL và khớp 100% với Entity `Booking` của Nhật.
- [ ] Cập nhật `pitchos-database/README.md` giải thích vai trò của `uq_booking_idempotency_key` trong đảm bảo tính toàn vẹn tầng CSDL khi client gửi lặp request (MT4).

### B. Nâng cấp Bộ Script Giám sát & Kiểm thử Vận hành (`scripts/`)
- [ ] **1. Nâng cấp `scripts/check-health.bat` và `scripts/check-health.sh`:**
  - Không chỉ kiểm `/actuator/health`, bổ sung kiểm tra đầy đủ cho cả 5 container Java (`8761`, `8081`, `8082`, `8084`, `8083`):
    - `/actuator/health`
    - `/actuator/health/liveness`
    - `/actuator/health/readiness`
    - `/actuator/metrics/http.server.requests` (trích số request & tổng thời gian xử lý)
    - Kiểm chứng bảo mật: `/actuator/env` trả `404` (không bị lộ ra ngoài).
- [ ] **2. Tạo mới `scripts/test-performance.bat` (và `.sh`) — Performance Monitoring:**
  - Gửi tự động **20 requests** liên tiếp (ví dụ `GET /api/v1/bookings/pitch-instance` và `GET /api/v1/pitches/1` kèm `X-Correlation-ID: perf-req-01..20`).
  - Ghi lại từng dòng: mã HTTP, thời gian phản hồi (ms) bằng `curl -w "%{time_total}"`, `instanceId` phục vụ (`pitch-instance-1` vs `pitch-instance-2`).
  - Tính và in ra tổng kết: số request thành công/lỗi, thời gian phản hồi **min / avg / max** và tỷ lệ cân bằng tải giữa 2 instance Pitch.
- [ ] **3. Tạo mới `scripts/check-db-integrity.bat` (và `.sh`) — Kiểm chứng DB trước/sau lỗi:**
  - Truy vấn nhanh số lượng bản ghi (`SELECT COUNT(*)`) và 5 đơn mới nhất (`id, user_id, pitch_id, total_price, status, idempotency_key`) trong `pitchos_booking_db.bookings` để chụp bằng chứng **TRƯỚC lỗi — TRONG lỗi — SAU phục hồi** cho KB2, KB3, KB4, KB5, KB6.

---

## 🧪 3. ĐẦU VIỆC THỰC NGHIỆM & BÁO CÁO

### A. Ghi nhận Baseline TRƯỚC cải tiến (Làm ngay Ngày 1–2 trước khi merge code TH9–10!)
- [ ] Chụp/lưu lại hiện trạng hệ thống KT2 trước khi nâng cấp để làm căn cứ so sánh cho Nhiệm vụ 6:
  1. Gọi `/actuator/health/liveness` & `/actuator/health/readiness` & `/actuator/metrics` trên bản KT2 → đang trả `404` (chưa phân tách probe, chưa có metrics).
  2. Gửi 1 request đặt sân trên bản KT2 → trích log Booking và Pitch cho thấy **không có `X-Correlation-ID`**, không thể grep liên kết 2 container khi có nhiều request đồng thời.
  3. Gửi lặp `POST /api/v1/bookings` trên bản KT2 → chứng minh khi không có `Idempotency-Key`, lần 2 bị văng `400` trùng giờ (không trả lại đơn đã tạo cho client khi mạng rớt response).

### B. Thực nghiệm & viết `docs/th9-10/03_MONITORING_HUNG.md` (Nhiệm vụ 3)
- [ ] **1. Giám sát Health Check phân tách (`liveness` ≠ `readiness`):**
  - Chạy `scripts/check-health.bat` lúc bình thường → cả `liveness` và `readiness` đều `UP`.
  - Dừng `mysql-pitch` → chụp kết quả chứng minh trên `pitchos-pitch-service-1` (8082):
    - `/actuator/health/liveness` **vẫn `UP`** (JVM tiến trình còn sống).
    - `/actuator/health/readiness` **chuyển `DOWN`** (mất kết nối DB, không sẵn sàng phục vụ).
  - Chứng minh `/actuator/env` và `/actuator/heapdump` bị chặn (`404`).
- [ ] **2. Performance Monitoring & Metrics:**
  - Chạy `scripts/test-performance.bat` (20 requests) + trích kết quả từ `/actuator/metrics/http.server.requests`.
  - Lập bảng thống kê `min / avg / max` thời gian phản hồi bình thường và đối chiếu với request chậm ở Kịch bản 4 (Linh) để nhận diện điểm nghẽn.
- [ ] **3. Đối chiếu Correlation ID xuyên dịch vụ (Kịch bản 7):**
  - Gửi 1 request đặt sân kèm `X-Correlation-ID: trace-pitchos-2026-01`.
  - Chạy lệnh trích log đối chiếu đồng thời 2 container:
    ```powershell
    docker compose logs pitchos-booking-service | Select-String "trace-pitchos-2026-01"
    docker compose logs pitchos-pitch-service-1 pitchos-pitch-service-2 | Select-String "trace-pitchos-2026-01"
    ```
  - Chụp ảnh & phân tích chuỗi thời gian xử lý xuyên dịch vụ.
- [ ] **4. Bảng phân tích log của ≥ 2 kịch bản lỗi:**
  - Lỗi 1: Lỗi nghiệp vụ từ Provider (ví dụ sân `9999` → `404` hoặc sân `bao_tri` → `400`).
  - Lỗi 2: Lỗi hạ tầng / Timeout (`503` khi dừng cả 2 Pitch hoặc khi Pitch trễ 5s).
  - Bảng ghi rõ: *Kịch bản lỗi | Mã Correlation ID | Dòng log Booking | Dòng log Pitch | Nguyên nhân gốc | Ảnh hưởng nghiệp vụ*.

### C. Thực nghiệm & viết `docs/th9-10/05_FAILURE_RECOVERY_HUNG.md` (Nhiệm vụ 5 — Kịch bản 3 & 6)
Thực hiện đầy đủ **2 kịch bản dịch vụ phụ thuộc không khả dụng** kèm bằng chứng DB trước/sau:
- [ ] **Kịch bản lỗi A — Dừng Provider `pitchos-pitch-service` (KB3 & KB6):**
  1. Chạy `scripts/check-db-integrity.bat` ghi nhận số dòng `bookings` ban đầu ($N$).
  2. Dừng **1 instance** (`docker compose stop pitchos-pitch-service-1`) → đặt sân vẫn thành công `201` (nhờ instance 2), DB tăng thành $N+1$.
  3. Dừng tiếp **instance 2** (`docker compose stop pitchos-pitch-service-2`) → gọi `POST /api/v1/bookings`:
     - Ghi nhận HTTP `503`, thời gian phản hồi nhanh/không treo.
     - Trích log Booking (`[cid=...]`).
     - Chạy `scripts/check-db-integrity.bat` chứng minh số dòng `bookings` **vẫn là $N+1$** (không sinh bản ghi rác/sai trạng thái).
  4. Khởi động lại cả 2 instance (`docker compose start pitchos-pitch-service-1 pitchos-pitch-service-2`) → chờ `/actuator/health/readiness` = `UP` và Eureka hiển thị `UP (2)` → gửi request đặt sân hợp lệ → `201 Created`, DB tăng sạch thành $N+2$.
- [ ] **Kịch bản lỗi B — Dừng CSDL phụ thuộc `mysql-pitch` (hoặc `mysql-booking`):**
  1. Ghi nhận số dòng `bookings` ban đầu.
  2. Chạy `docker compose stop mysql-pitch` → kiểm tra `liveness` (`UP`) vs `readiness` (`DOWN`) trên Pitch Service → gọi `POST /api/v1/bookings` → ghi nhận phản hồi lỗi có kiểm soát và log HikariCP/Feign → kiểm tra `bookings` không sinh bản ghi rác.
  3. Chạy `docker compose start mysql-pitch` → chờ `readiness` chuyển lại `UP` → đặt sân hợp lệ thành công và kiểm tra dữ liệu DB bảo toàn qua Named Volume (`mysql_pitch_data`, `mysql_booking_data`).

### D. Viết `docs/th9-10/06_IMPROVEMENT_HUNG.md` (Nhiệm vụ 6 — Đánh giá & Cải tiến TRƯỚC vs SAU)
Tổng hợp từ cả 4 thành viên để trình bày rõ **3 cải tiến thực tế** (vượt yêu cầu tối thiểu ≥ 1):
1. **Cải tiến 1 — Chống trùng đơn đặt sân bằng `Idempotency-Key` (Nhật + Hùng):** Mô tả vấn đề KT2 → Nguyên nhân gốc → Giải pháp (Header + DB Unique Index) → Diff code → Kết quả kiểm thử lại **TRƯỚC vs SAU**.
2. **Cải tiến 2 — Truy vết xuyên dịch vụ bằng `X-Correlation-ID` + Log thời gian xử lý (Nhật + Linh + Hoàng):** Mô tả vấn đề → Giải pháp (Filter + MDC + Feign Interceptor) → Diff code → Kết quả đối chiếu log **TRƯỚC vs SAU**.
3. **Cải tiến 3 — Giám sát chuẩn sản xuất: tách `liveness`/`readiness` + `metrics` + bộ Test Auth (Hùng + Hoàng + Linh):** Mô tả vấn đề → Giải pháp → Kết quả kiểm thử sự cố MySQL & độ phủ test **TRƯỚC vs SAU**.

---

## ✅ 4. CHECKLIST NGHIỆM THU TRƯỚC KHI MERGE
- [ ] `pitchos-database/booking-init.sql` có cột `idempotency_key` + `UNIQUE KEY` khởi tạo sạch trong Docker MySQL.
- [ ] Các script `scripts/check-health.bat`, `scripts/test-performance.bat`, `scripts/check-db-integrity.bat` chạy sạch không lỗi encoding trên Windows CMD/PowerShell.
- [ ] Có đủ bằng chứng ảnh/log/SQL cho cả **2 kịch bản không khả dụng** (dừng Pitch & dừng MySQL), **Performance 20 requests**, **Correlation ID 2 container** và **TRƯỚC vs SAU cải tiến**.
- [ ] Gửi các Test Cases `TC-FAIL-*`, `TC-REC-*`, `TC-OBS-*` (chuẩn 14 trường) cho **Hoàng** tổng hợp vào `01_TEST_PLAN_HOANG.md` và `02_TEST_EXECUTION_REPORT_HOANG.md`.
- [ ] Hoàn thành đủ 3 file: `docs/th9-10/03_MONITORING_HUNG.md`, `docs/th9-10/05_FAILURE_RECOVERY_HUNG.md`, `docs/th9-10/06_IMPROVEMENT_HUNG.md`.
