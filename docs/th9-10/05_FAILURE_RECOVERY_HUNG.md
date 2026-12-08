# 🛡️ BÁO CÁO FAILURE TESTING & RECOVERY TESTING (NHIỆM VỤ 5)
## BÀI THỰC HÀNH 9–10 — HỆ THỐNG ĐẶT SÂN BÓNG TRỰC TUYẾN (PITCHOS)

> **Người phụ trách:** HÙNG (Phối hợp cùng Linh & Nhật)  
> **Phạm vi đáp ứng:** Mục tiêu **MT4** (Toàn vẹn nghiệp vụ), **Nhiệm vụ 5** (Mục 8.1.5 — tối thiểu ≥ 2 kịch bản không khả dụng), **Kịch bản 3** (Provider không khả dụng) và **Kịch bản 6** (Khả năng phục hồi)  
> **Script tự động đi kèm:** [check-db-integrity.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/check-db-integrity.bat), [check-health.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/check-health.bat), [test-persistence.bat](file:///c:/Users/viduc/Downloads/PTPM/scripts/test-persistence.bat)

---

## 1. TỔNG QUAN PHẠM VI KIỂM THỬ SỰ CỐ & PHỤC HỒI

Nhóm thực hiện **02 kịch bản dịch vụ phụ thuộc không khả dụng độc lập** trên hệ thống 8 container Docker Compose, kiểm chứng xuyên suốt **4 chiều**: (1) Phản hồi HTTP & thời gian timeout, (2) Trạng thái Health Probe (`liveness` vs `readiness`), (3) Log liên dịch vụ kèm `X-Correlation-ID`, và (4) **Trạng thái CSDL `pitchos_booking_db.bookings` TRƯỚC lỗi — TRONG lỗi — SAU phục hồi**.

| Mã kịch bản | Thành phần bị dừng | Mục tiêu kiểm chứng | Tương ứng đề bài |
|---|---|---|---|
| **Kịch bản lỗi A** | `pitchos-pitch-service-1` → sau đó cả `pitchos-pitch-service-2` | Khả năng chịu lỗi 1 instance, hành vi fail-fast `503` khi mất toàn bộ Provider, DB sạch và phục hồi thật sau khi bật lại | **Kịch bản 3 & Kịch bản 6** |
| **Kịch bản lỗi B** | `mysql-pitch` (CSDL của Provider) | Phân tách `liveness` (`UP`) vs `readiness` (`DOWN`), hành vi khi DB phụ thuộc sập, DB Booking sạch và phục hồi dữ liệu qua Named Volume | **Nhiệm vụ 5 (lỗi phụ thuộc thứ 2) & Kịch bản 6** |

---

## 2. KỊCH BẢN LỖI A — PROVIDER `pitchos-pitch-service` KHÔNG KHẢ DỤNG (KB3 & KB6)

### Quy trình thực hiện lệnh chuẩn:
```powershell
# Bước 0: Ghi nhận trạng thái DB TRƯỚC lỗi (số dòng = N)
.\scripts\check-db-integrity.bat KBA_TRUOC_LOI --no-pause

# Bước 1 (Chịu lỗi 1 instance): Dừng pitch-1, vẫn còn pitch-2
docker compose stop pitchos-pitch-service-1
# -> Gửi POST /api/v1/bookings từ Postman (khung giờ hợp lệ #1) => Kỳ vọng: 201 Created, DB = N + 1

# Bước 2 (Toàn bộ Provider không khả dụng - KB3): Dừng tiếp pitch-2
docker compose stop pitchos-pitch-service-2
# -> Gửi POST /api/v1/bookings từ Postman (khung giờ hợp lệ #2, kèm X-Correlation-ID: fail-kba-01)
# => Kỳ vọng: 503 Service Unavailable, không treo, không sinh bản ghi mới
.\scripts\check-db-integrity.bat KBA_TRONG_LOI --no-pause
docker compose logs --tail=30 pitchos-booking-service | Select-String "fail-kba-01"

# Bước 3 (Phục hồi - KB6): Khởi động lại cả 2 instance Pitch
docker compose start pitchos-pitch-service-1 pitchos-pitch-service-2
# -> Chờ ~25-35s để Spring Boot khởi động và đăng ký lại vào Eureka
.\scripts\check-health.bat --no-pause
# -> Gửi lại POST /api/v1/bookings từ Postman (khung giờ hợp lệ #2)
# => Kỳ vọng: 201 Created, DB tăng sạch lên N + 2
.\scripts\check-db-integrity.bat KBA_SAU_PHUC_HOI --no-pause
```

### Bảng ghi nhận kết quả & bằng chứng DB trước/sau lỗi (Kịch bản A)

| Giai đoạn | Thao tác | Health `readiness` Pitch (`8082`/`8084`) | Kết quả API `POST /api/v1/bookings` | Số dòng `bookings` | Bản ghi lỗi (`invalid_bookings`) | Bằng chứng |
|---|---|:---:|---|:---:|:---:|---|
| 0. Trước lỗi | Hệ thống chạy đủ 8 container | `UP` / `UP` | — | `[Điền N]` | `0` | `evidence/KBA_0_db_before.png` |
| 1. Dừng `pitch-1` | `stop pitchos-pitch-service-1` | `OFF` / `UP` | `[Kỳ vọng: 201 Created]` | `[N + 1]` | `0` | `evidence/KBA_1_failover_ok.png` |
| 2. Dừng cả `pitch-2` | `stop pitchos-pitch-service-2` | `OFF` / `OFF` | `[Kỳ vọng: 503 Service Unavailable]` | **`[Vẫn N + 1]`** | **`0`** | `evidence/KBA_2_503_and_db.png` |
| 3. Phục hồi | `start pitch-1 pitch-2` → đặt sân thật | `UP` / `UP` | `[Kỳ vọng: 201 Created]` | **`[N + 2]`** | **`0`** | `evidence/KBA_3_recovery_ok.png` |

---

## 3. KỊCH BẢN LỖI B — CSDL PHỤ THUỘC `mysql-pitch` KHÔNG KHẢ DỤNG (NV5 & KB6)

### Quy trình thực hiện lệnh chuẩn:
```powershell
# Bước 0: Ghi nhận trạng thái DB TRƯỚC lỗi (số dòng = M)
.\scripts\check-db-integrity.bat KBB_TRUOC_LOI --no-pause

# Bước 1: Dừng container CSDL mysql-pitch (2 container Pitch Java vẫn đang chạy!)
docker compose stop mysql-pitch

# Bước 2: Kiểm tra phân tách liveness vs readiness trên Pitch-1 (:8082) và Pitch-2 (:8084)
.\scripts\check-health.bat --no-pause
# => Kỳ vọng: /actuator/health/liveness = 200 UP | /actuator/health/readiness = 503 DOWN

# Bước 3: Gửi POST /api/v1/bookings (kèm X-Correlation-ID: fail-kbb-01)
# => Kỳ vọng: Lỗi có kiểm soát (502/503), Booking không treo, DB bookings vẫn là M dòng (0 rác)
.\scripts\check-db-integrity.bat KBB_TRONG_LOI --no-pause
docker compose logs --tail=30 pitchos-pitch-service-1 pitchos-pitch-service-2 | Select-String "fail-kbb-01"

# Bước 4 (Phục hồi): Khởi động lại mysql-pitch
docker compose start mysql-pitch
# -> Chờ ~15-20s, kiểm tra readiness phục hồi 200 UP
.\scripts\check-health.bat --no-pause
# -> Gửi POST /api/v1/bookings hợp lệ => Kỳ vọng: 201 Created, dữ liệu pitches & bookings nguyên vẹn
.\scripts\check-db-integrity.bat KBB_SAU_PHUC_HOI --no-pause
```

### Bảng ghi nhận kết quả & bằng chứng DB trước/sau lỗi (Kịch bản B)

| Giai đoạn | Thao tác | `liveness` Pitch | `readiness` Pitch | Kết quả API `POST /api/v1/bookings` | Số dòng `bookings` | Dữ liệu `pitches` (Named Volume) | Bằng chứng |
|---|---|:---:|:---:|---|:---:|:---:|---|
| 0. Trước lỗi | Hệ thống chạy đủ 8 container | `200 UP` | `200 UP` | — | `[Điền M]` | `4 sân` | `evidence/KBB_0_before.png` |
| 1. Dừng `mysql-pitch` | `stop mysql-pitch` | **`200 UP`** | **`503 DOWN`** | `[Kỳ vọng: 502/503]` | **`[Vẫn M]`** | Tạm không truy vấn được | `evidence/KBB_1_db_down.png` |
| 2. Phục hồi | `start mysql-pitch` → đặt sân thật | `200 UP` | **`200 UP`** | `[Kỳ vọng: 201 Created]` | **`[M + 1]`** | **`4 sân (nguyên vẹn)`** | `evidence/KBB_2_recovered.png` |

---

## 4. ĐẶC TẢ TEST CASES FAILURE & RECOVERY (MẪU 14 TRƯỜNG — MỤC 8.3)

| Trường | `TC-FAIL-01` | `TC-FAIL-02` | `TC-FAIL-03` | `TC-REC-01` | `TC-REC-02` |
|---|---|---|---|---|---|
| **Test Case ID** | `TC-FAIL-01` | `TC-FAIL-02` | `TC-FAIL-03` | `TC-REC-01` | `TC-REC-02` |
| **Test Case Name** | Chịu lỗi khi dừng 1 trong 2 instance Provider Pitch | Toàn bộ Provider Pitch không khả dụng (KB3) | CSDL phụ thuộc `mysql-pitch` không khả dụng | Phục hồi nghiệp vụ sau khi bật lại 2 instance Pitch (KB6) | Phục hồi nghiệp vụ & dữ liệu sau khi bật lại `mysql-pitch` (KB6) |
| **Test Type** | Failure / High Availability | Failure | Failure | Recovery | Recovery |
| **Objective** | Chứng minh hệ thống tự chuyển tải sang `pitch-2` khi `pitch-1` dừng | Chứng minh Booking trả `503`, không treo và không tạo đơn rác khi mất hoàn toàn Pitch | Chứng minh `readiness` chuyển `DOWN` (trong khi `liveness` giữ `UP`) và DB Booking an toàn khi mất `mysql-pitch` | Chứng minh sau restart Pitch đăng ký lại Eureka, `readiness`=`UP` và đặt sân thật thành công | Chứng minh sau restart `mysql-pitch`, `readiness` phục hồi `UP`, dữ liệu Volume nguyên vẹn và đặt sân thành công |
| **Preconditions** | 8 container chạy `healthy`, có token role `user` | `pitch-1` đã dừng, tiếp tục dừng `pitch-2` | 8 container chạy `healthy` | Đang ở trạng thái kết thúc `TC-FAIL-02` | Đang ở trạng thái kết thúc `TC-FAIL-03` |
| **Input Data** | `POST /api/v1/bookings` khung giờ hợp lệ `#1` | `POST /api/v1/bookings` khung giờ `#2`, `X-Correlation-ID: fail-kba-01` | `POST /api/v1/bookings` khung giờ `#3`, `X-Correlation-ID: fail-kbb-01` | `POST /api/v1/bookings` khung giờ `#2` | `POST /api/v1/bookings` khung giờ `#3` |
| **Steps** | 1. `docker compose stop pitchos-pitch-service-1`<br>2. Gọi đặt sân<br>3. Chạy `check-db-integrity.bat` | 1. `docker compose stop pitchos-pitch-service-2`<br>2. Gọi đặt sân<br>3. Kiểm log & chạy `check-db-integrity.bat` | 1. `docker compose stop mysql-pitch`<br>2. Chạy `check-health.bat`<br>3. Gọi đặt sân & kiểm DB | 1. `docker compose start pitchos-pitch-service-1 pitchos-pitch-service-2`<br>2. Chờ `readiness`=`UP`<br>3. Gọi đặt sân & kiểm DB | 1. `docker compose start mysql-pitch`<br>2. Chờ `readiness`=`UP`<br>3. Gọi đặt sân & kiểm DB |
| **Expected Result** | Trả `201 Created`, `pitch-2` xử lý, DB tăng 1 đơn hợp lệ | Trả `503 Service Unavailable`, log ghi nhận `cid`, số dòng DB không đổi | `liveness`=`200 UP`, `readiness`=`503 DOWN`, API lỗi có kiểm soát, DB Booking không sinh rác | `readiness`=`200 UP`, đặt sân trả `201`, DB tăng đúng 1 dòng hợp lệ | `readiness`=`200 UP`, dữ liệu `pitches` nguyên vẹn, đặt sân trả `201`, DB tăng 1 dòng |
| **Actual Result** | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` | `[Chờ chạy]` |
| **HTTP Status** | `201` | `503` | `502` / `503` | `201` | `201` |
| **Execution Status** | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| **Evidence** | `evidence/KBA_1_*.png` | `evidence/KBA_2_*.png` | `evidence/KBB_1_*.png` | `evidence/KBA_3_*.png` | `evidence/KBB_2_*.png` |
| **Analysis** | Spring Cloud LoadBalancer + Eureka loại bỏ instance dừng và định tuyến qua instance sống | Timeout + Error Mapping giúp Booking fail-fast, bảo toàn tính nhất quán `pitchos_booking_db` | HikariCP báo lỗi DB cho Actuator Readiness trong khi JVM giữ nguyên không crash | Cơ chế tự đăng ký Eureka & `restart: unless-stopped` đảm bảo tự phục hồi sạch | Named Volume `mysql_pitch_data` bảo toàn dữ liệu ngoài vòng đời container |
| **Improvement** | Bổ sung Retry có kiểm soát cho `GET /api/v1/pitches/{id}` giảm lỗi thoáng qua lúc Eureka chưa kịp xóa instance chết | Có thể mở rộng Circuit Breaker (Resilience4j) để ngắt mạch nhanh khi Pitch chết kéo dài | Đã tách `liveness`/`readiness` tránh Docker restart vòng lặp khi lỗi nằm ở DB | Tự động hóa kiểm tra bằng `check-health.bat` và `check-db-integrity.bat` | Chuẩn hóa quy trình đối chiếu DB trước/sau sự cố |

---

## 5. BẢNG TỔNG HỢP TEST EXECUTION REPORT (PHẦN FAILURE & RECOVERY — GỬI HOÀNG GỘP)

| Test Case ID | Expected | Actual | Status | Evidence |
|---|---|---|:---:|---|
| `TC-FAIL-01` | Dừng `pitch-1` → đặt sân vẫn trả `201`, DB tăng 1 | `[Chờ chạy]` | `[PENDING]` | `evidence/KBA_1_failover_ok.png` |
| `TC-FAIL-02` | Dừng cả `pitch-1` & `pitch-2` → trả `503`, DB không tăng dòng rác | `[Chờ chạy]` | `[PENDING]` | `evidence/KBA_2_503_and_db.png` |
| `TC-FAIL-03` | Dừng `mysql-pitch` → `liveness` `UP`, `readiness` `DOWN`, DB Booking sạch | `[Chờ chạy]` | `[PENDING]` | `evidence/KBB_1_db_down.png` |
| `TC-REC-01` | Bật lại 2 Pitch → `readiness` `UP` → đặt sân thật `201`, DB tăng 1 | `[Chờ chạy]` | `[PENDING]` | `evidence/KBA_3_recovery_ok.png` |
| `TC-REC-02` | Bật lại `mysql-pitch` → `readiness` `UP` → đặt sân thật `201`, Volume nguyên vẹn | `[Chờ chạy]` | `[PENDING]` | `evidence/KBB_2_recovered.png` |
