# 🗄️ Quản Trị Cơ Sở Dữ Liệu Phân Tán (Database-per-Service) — PitchOS
## BÀI KIỂM TRA SỐ 2 (TX2) — PTPM HƯỚNG DỊCH VỤ
**Kỹ sư phụ trách:** HÙNG (Database Administrator & Backend Data Engineer)

---

## 📌 1. NGUYÊN TẮC THIẾT KẾ CƠ SỞ DỮ LIỆU
1. **Database-per-Service:** Mỗi Microservice sở hữu hoàn toàn độc quyền một CSDL riêng biệt:
   * `pitchos-auth-service` ➔ CSDL: `pitchos_user_db` *(Volume: `mysql_auth_data`)*
   * `pitchos-pitch-service` ➔ CSDL: `pitchos_pitch_db` *(Volume: `mysql_pitch_data` — dùng chung 2 instances Pitch)*
   * `pitchos-booking-service` ➔ CSDL: `pitchos_booking_db` *(Volume: `mysql_booking_data`)*
2. **Không tạo Foreign Key vật lý:** Bảng `bookings` chỉ lưu trữ **Logical ID** (`user_id`, `pitch_id`) dạng `BIGINT`. Tính toàn vẹn dữ liệu được đảm bảo thông qua tầng ứng dụng (OpenFeign gọi sang Provider để kiểm tra sự tồn tại trước khi tạo đơn).
3. **Bảo toàn dữ liệu bằng Docker Named Volume:** Dữ liệu CSDL ghi xuống ổ đĩa máy chủ ngoài vòng đời container, không bị mất khi chạy lệnh `docker compose down` (chỉ mất nếu cố ý dùng cờ `-v`).

---

## 📂 2. DANH MỤC 3 FILE SQL KHỞI TẠO TỰ ĐỘNG (DOCKER INIT)

Thư mục này chứa đúng 3 file SQL chuẩn hóa phục vụ tự động nạp khi container MySQL khởi động lần đầu qua `/docker-entrypoint-initdb.d/`:

| Tên File SQL | CSDL Khởi tạo | Bảng Dữ liệu | Mô tả & Dữ liệu mẫu |
|---|---|---|---|
| **`auth-init.sql`** | `pitchos_user_db` | `users` | Nạp 3 tài khoản mẫu đại diện cho 3 vai trò (`admin`, `chusan`, `user`), mật khẩu băm BCrypt. |
| **`pitch-init.sql`** | `pitchos_pitch_db` | `pitches` | Nạp danh mục 4 sân bóng mẫu (Sân 5, Sân 7, Sân 10 và 1 sân đang bảo trì để test lỗi 502/400). |
| **`booking-init.sql`** | `pitchos_booking_db` | `bookings` | Tạo bảng đặt sân kèm chỉ mục `idx_booking_pitch_time`, cột `idempotency_key` (`UNIQUE KEY uq_booking_idempotency_key`) cho TH9–10 và nạp 1 đơn đặt mẫu. |

---

## 🛡️ 3. BỔ SUNG CHO BÀI THỰC HÀNH 9–10 (IDEMPOTENCY & TOÀN VẸN DỮ LIỆU — MT4)

Trong **Kịch bản 5 (Request lặp / Duplicate Request)** của Bài thực hành 9–10, bảng `bookings` trong `pitchos_booking_db` được bổ sung:
- Cột **`idempotency_key VARCHAR(100) NULL`**: lưu giá trị header `Idempotency-Key` do Client gửi lên khi gọi `POST /api/v1/bookings`.
- Ràng buộc **`UNIQUE KEY uq_booking_idempotency_key (idempotency_key)`**:
  - Cho phép nhiều giá trị `NULL` (tương thích ngược với các request không truyền `Idempotency-Key`).
  - Bảo vệ ở tầng CSDL trước tình huống **race condition** khi hai request lặp cùng một `Idempotency-Key` đi vào `pitchos-booking-service` tại đúng một thời điểm — đảm bảo bảng `bookings` chỉ chứa tối đa **1 bản ghi** cho mỗi khóa.

> **Lưu ý nâng cấp khi volume `mysql_booking_data` đã tồn tại từ KT2:**  
> Docker chỉ chạy lại `/docker-entrypoint-initdb.d/*.sql` khi volume trống. Nếu muốn áp dụng cột mới mà không xóa dữ liệu cũ, chạy lệnh `ALTER TABLE` sau (hoặc để Hibernate `ddl-auto=update` của Nhật tự thêm cột):
> ```bash
> docker exec -e MYSQL_PWD=123456 mysql-booking mysql -uroot pitchos_booking_db -e "ALTER TABLE bookings ADD COLUMN idempotency_key VARCHAR(100) NULL, ADD UNIQUE KEY uq_booking_idempotency_key (idempotency_key);"
> ```

---

## 🚀 4. HƯỚNG DẪN KIỂM TRA DỮ LIỆU TRÊN DOCKER

### Kiểm tra dữ liệu trực tiếp trên từng container MySQL:
```bash
# Truy vấn danh sách tài khoản (Auth DB)
docker exec -e MYSQL_PWD=123456 mysql-auth mysql -uroot -e "SELECT id, username, email, role FROM pitchos_user_db.users;"

# Truy vấn danh mục sân bóng (Pitch DB)
docker exec -e MYSQL_PWD=123456 mysql-pitch mysql -uroot -e "SELECT id, name, price_per_hour, status FROM pitchos_pitch_db.pitches;"

# Truy vấn các đơn đặt sân kèm idempotency_key (Booking DB)
docker exec -e MYSQL_PWD=123456 mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, total_price, status, idempotency_key, created_at FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 10;"
```

### Kiểm chứng toàn vẹn dữ liệu tự động trước/sau lỗi (TH9–10):
```bat
.\scripts\check-db-integrity.bat TRUOC_LOI
.\scripts\check-db-integrity.bat SAU_LOI
.\scripts\check-db-integrity.bat SAU_PHUC_HOI
```
