# ⚽ PitchOS — Hệ Thống Web Đặt Sân Bóng Trực Tuyến (Microservices)

**PitchOS** là hệ thống web đặt sân bóng đá trực tuyến được xây dựng theo kiến trúc **Microservices** (Spring Boot 3 + Spring Cloud + Next.js 16 + MySQL 8 + Docker Compose), tích hợp **Service Discovery (Eureka)**, **Cân bằng tải (OpenFeign + LoadBalancer)**, **Bảo mật JWT & RBAC**, **Chống đặt trùng (Idempotency-Key)** và **Thông báo đơn đặt sân tức thì qua Telegram Bot**.

> 📚 Dự án thuộc học phần **Phát triển phần mềm hướng dịch vụ (SOA / Microservices 2026)** — bao gồm đầy đủ mã nguồn hệ thống web, kiểm thử tự động, kịch bản vận hành Docker và bộ tài liệu KT2 & TH9–10 trong thư mục [`docs/`](docs/).

---

## ✨ 1. TÍNH NĂNG HỆ THỐNG WEB

Giao diện web (**Next.js 16 + Tailwind CSS**) hỗ trợ **Chế độ Sáng/Tối** và tối ưu responsive cho cả **PC** lẫn **Mobile** (lưới 2 sân/hàng trên mobile, điều hướng gọn gàng theo vai trò).

### 👤 Khách hàng (`user`) & Khách vãng lai
- **Tìm kiếm & duyệt sân bóng (`/`):** Lọc theo tên, địa chỉ, loại sân (`Sân 5`, `Sân 7`, `Sân 10`), trạng thái hoạt động/bảo trì và phân trang.
- **Chi tiết sân bóng (`/san/[id]`):** Xem giá thuê/giờ, địa chỉ, mở chỉ đường **Google Maps**, nút **Gọi chủ sân** (`tel:`) và sao chép SĐT chủ sân.
- **Đặt sân trực tuyến:** Chọn ngày & khung giờ thi đấu, tự động tính tổng tiền, chặn đặt trùng giờ, hỗ trợ `Idempotency-Key` chống bấm đúp.
- **Lịch sử đặt sân (`/lich-su`) & Hồ sơ (`/tai-khoan`):** Theo dõi toàn bộ đơn theo trạng thái (`Chờ duyệt`, `Đã duyệt`, `Từ chối`).

### 🏟️ Chủ sân (`chusan`)
- **Quản lý sân của mình (`/chu-san/san`):** Đăng sân mới (kèm SĐT liên hệ chủ sân), **chỉnh sửa thông tin / giá / ảnh**, chuyển trạng thái hoạt động ↔ bảo trì, và **xóa sân** thuộc quyền sở hữu (hệ thống chặn truy cập trái phép sân của chủ khác với `403 Forbidden`).
- **Duyệt đơn đặt sân (`/chu-san/don-dat`):** Xem danh sách đơn đặt thuộc các sân của mình, lọc theo trạng thái, tìm kiếm, duyệt hoặc từ chối trực tiếp 1 chạm (hoặc duyệt nhanh theo mã đơn).
- **Cài đặt thông báo Telegram (`/chu-san/cai-dat`):**
  - Bấm **Kết nối thông báo Telegram** để sinh **mã ngẫu nhiên 16 ký tự** kèm đường dẫn mở bot (`https://t.me/<bot>?start=<TOKEN>`).
  - **Mỗi token chỉ kết nối được đúng 1 lần duy nhất** (hết hạn sau 15 phút; tái sử dụng sẽ bị bot từ chối).
  - Tự động đồng bộ trạng thái kết nối và nhận **thông báo Telegram tức thì** mỗi khi có khách hàng đặt sân mới.

### 🛡️ Quản trị viên (`admin`)
- **Quản lý toàn bộ sân (`/quan-tri/san`):** Xem, tìm kiếm, thêm, chỉnh sửa, bật/tắt bảo trì và xóa mọi sân trên hệ thống.
- **Quản lý tài khoản (`/quan-tri/khach-hang`):** Tìm kiếm, lọc theo vai trò và trạng thái; **chỉnh sửa thông tin, đổi vai trò/mật khẩu**, **khóa / mở khóa tài khoản** (`active`), xóa tài khoản (có cơ chế bảo vệ không cho tự khóa/xóa chính mình).
- **Duyệt đơn toàn hệ thống (`/quan-tri/don-dat`):** Giám sát và duyệt/từ chối mọi đơn đặt sân.
- **Cài đặt Telegram Bot (`/quan-tri/cai-dat`):**
  - Cấu hình **Bot Token** (xác thực tự động qua Telegram `/getMe`), bật/tắt chức năng gửi thông báo toàn hệ thống và đồng bộ `/start`.
  - Theo dõi trạng thái kết nối Telegram của tất cả chủ sân và **Reset token 16 ký tự mới** có **delay chống spam 60 giây** (`429 Too Many Requests` + header `Retry-After` + đếm ngược trực tiếp trên giao diện).

---

## 🧭 2. KIẾN TRÚC TỔNG THỂ (9 CONTAINERS)

```text
                      Trình duyệt (PC / Mobile)
                                 │
                                 ▼
                  ┌─────────────────────────────┐
                  │   pitchos-frontend (:3000)  │
                  │    Next.js 16 + Tailwind    │
                  └──────────────┬──────────────┘
                                 │ REST API + Bearer JWT
           ┌─────────────────────┼──────────────────────────┐
           ▼                     ▼                          ▼
   ┌──────────────┐      ┌──────────────┐   OpenFeign + LB  ┌─────────────────────────┐
   │ auth-service │      │booking-servic│──────────────────►│ pitch-service-1 (:8082) │
   │  Cổng: 8081  │      │  Cổng: 8083  │    Service ID:    │ pitch-service-2 (:8084) │
   │              │      │  (CONSUMER)  │  pitchos-pitch-   │ (PROVIDER - 2 INSTANCE) │
   └──────┬───────┘      └──┬────────┬──┘     service       └────────────┬────────────┘
          │                 │        │                                   │
          │                 │        └─────► Telegram Bot API (HTTPS)    │
          │                 │               (@Async alerts + /start)     │
          │         Heartbeat / Đăng ký danh bạ                          │
          └─────────────────┼──────────────────────────────┐             │
                            ▼                              ▼             ▼
                  ┌────────────────────┐      ┌──────────────────────────────────┐
                  │  service-registry  │      │     Mạng nội bộ: pitchos-network │
                  │ Eureka Server:8761 │      └──────────────────────────────────┘
                  └────────────────────┘
          │                 │                                            │
          ▼                 ▼                                            ▼
 ┌──────────────────┐ ┌──────────────────┐                     ┌──────────────────┐
 │ mysql-auth(:3307)│ │mysql-booking:3309│                     │mysql-pitch(:3308)│
 │ pitchos_user_db  │ │pitchos_booking_db│                     │ pitchos_pitch_db │
 │ Vol: auth_data   │ │Vol: booking_data │                     │ Vol: pitch_data  │
 └──────────────────┘ └──────────────────┘                     └──────────────────┘
```

### Bảng cấu hình 9 container trong `docker-compose.yml`

| Container | Service ID (Eureka) | Cổng Host | CSDL / Volume | Vai trò |
|---|---|:---:|---|---|
| **`pitchos-frontend`** | – | `3000` | – | Giao diện web Next.js 16 (Khách hàng, Chủ sân, Admin) |
| **`pitchos-service-registry`** | – | `8761` | – | Netflix Eureka Server quản lý danh bạ dịch vụ |
| **`pitchos-auth-service`** | `pitchos-auth-service` | `8081` | `pitchos_user_db` (`mysql_auth_data`) | Xác thực JWT, phân quyền RBAC, quản trị tài khoản |
| **`pitchos-pitch-service-1`** | `pitchos-pitch-service` | `8082` | `pitchos_pitch_db` (`mysql_pitch_data`) | Provider quản lý sân bóng — Instance 1 |
| **`pitchos-pitch-service-2`** | `pitchos-pitch-service` | `8084` | `pitchos_pitch_db` (`mysql_pitch_data`) | Provider quản lý sân bóng — Instance 2 (chung CSDL) |
| **`pitchos-booking-service`** | `pitchos-booking-service` | `8083` | `pitchos_booking_db` (`mysql_booking_data`) | Consumer đặt sân, duyệt đơn, chống trùng lịch & Telegram Bot |
| **`mysql-auth`** | – | `3307` | `mysql_auth_data` | MySQL 8.0 độc lập cho Auth Service |
| **`mysql-pitch`** | – | `3308` | `mysql_pitch_data` | MySQL 8.0 độc lập cho 2 Instance Pitch |
| **`mysql-booking`** | – | `3309` | `mysql_booking_data` | MySQL 8.0 độc lập cho Booking Service |

---

## 🚀 3. HƯỚNG DẪN KHỞI CHẠY

### Cách 1: Khởi chạy toàn bộ 9 container bằng Docker Compose (Khuyến nghị)

**Yêu cầu:** Docker Desktop đang chạy, Git, RAM trống tối thiểu 4–6 GB, các cổng `3000`, `8761`, `8081–8084`, `3307–3309` còn trống.

```powershell
# 1. Clone dự án
git clone https://github.com/viduchung/PTPM.git PitchOS
cd PitchOS

# 2. Tạo file biến môi trường từ mẫu
Copy-Item .env.example .env

# 3. Build và khởi chạy toàn bộ 9 container
docker compose up -d --build

# 4. Kiểm tra trạng thái cho tới khi tất cả đạt (healthy)
docker compose ps
```

> 💡 Lần build đầu mất khoảng 5–7 phút để tải image và dependencies. Có thể chạy nhanh script [scripts/check-health.bat](scripts/check-health.bat) (hoặc `bash scripts/check-health.sh`) để kiểm tra toàn bộ health endpoints.

### Cách 2: Chạy phát triển cục bộ (không cần Docker)
- **Yêu cầu:** JDK 17, Maven 3.9+, Node.js 20+, MySQL 8 (chạy 3 schema trong `backend/pitchos-database/`).
- Khởi chạy lần lượt các service trong `backend/`: `pitchos-service-registry` (`:8761`) → `pitchos-auth-service` (`:8081`), `pitchos-pitch-service` (`:8082`), `pitchos-booking-service` (`:8083`).
- Khởi chạy Frontend:
  ```powershell
  cd frontend
  npm install
  npm run dev
  ```

### Các địa chỉ truy cập chính

| Địa chỉ | Mô tả |
|---|---|
| <http://localhost:3000> | **Ứng dụng Web PitchOS** (Trang chủ đặt sân) |
| <http://localhost:8761> | **Eureka Dashboard** (`PITCHOS-PITCH-SERVICE` hiện `UP (2)`) |
| <http://localhost:8081/actuator/health> | Health check Auth Service |
| <http://localhost:8082/actuator/health> | Health check Pitch Service Instance 1 |
| <http://localhost:8084/actuator/health> | Health check Pitch Service Instance 2 |
| <http://localhost:8083/actuator/health> | Health check Booking Service |
| <http://localhost:8083/api/v1/bookings/pitch-instance> | Kiểm tra cân bằng tải Round-Robin giữa 2 instance Pitch |

### Tài khoản mẫu (Mật khẩu dùng chung: `123456`)

| Tên đăng nhập | Vai trò | Đường dẫn quản trị tương ứng |
|---|---|---|
| `admin` | `admin` | `/quan-tri/san`, `/quan-tri/khach-hang`, `/quan-tri/don-dat`, `/quan-tri/cai-dat` |
| `chusan` | `chusan` | `/chu-san/san`, `/chu-san/don-dat`, `/chu-san/cai-dat` |
| `user` | `user` | `/`, `/san/[id]`, `/lich-su`, `/tai-khoan` |

### Dừng hệ thống an toàn

```powershell
# Dừng container nhưng GIỮ NGUYÊN dữ liệu trong 3 Named Volumes
docker compose down
```

> ⚠️ **Không dùng cờ `-v`** (`docker compose down -v`) trừ khi bạn muốn xóa sạch toàn bộ dữ liệu trong CSDL.

---

## 🔌 4. TÓM TẮT REST API CHÍNH

> Chi tiết hợp đồng API xem tại [docs/api/api-contract.md](docs/api/api-contract.md) và bộ Postman tại [postman/collection.json](postman/collection.json).

### Auth & User Service (`http://localhost:8081/api/v1`)
- `POST /auth/register`, `POST /auth/login` — Đăng ký, đăng nhập cấp Bearer JWT (chặn tài khoản bị khóa).
- `GET /users/me` — Lấy thông tin tài khoản hiện tại.
- `GET /users`, `PUT /users/{id}`, `PATCH /users/{id}/status`, `DELETE /users/{id}` — Quản trị tài khoản (`admin`).

### Pitch Service (`http://localhost:8082/api/v1` & `:8084`)
- `GET /pitches`, `GET /pitches/{id}` — Danh sách sân & chi tiết sân (kèm `ownerId`, `ownerPhone`).
- `GET /pitches/my-pitches` — Danh sách sân của chủ sân đang đăng nhập (`chusan` / `admin`).
- `POST /pitches`, `PUT /pitches/{id}`, `PATCH /pitches/{id}/status`, `DELETE /pitches/{id}` — Thêm, sửa, bảo trì, xóa sân (kiểm tra quyền sở hữu `ownerId`).
- `GET /instance-info` — Trả về `INSTANCE_ID` phục vụ kiểm thử cân bằng tải.

### Booking & Telegram Service (`http://localhost:8083/api/v1`)
- `POST /bookings` — Đặt sân mới (`user`, hỗ trợ header `Idempotency-Key`, tự động gửi thông báo Telegram cho chủ sân).
- `GET /bookings/my-bookings` — Lịch sử đặt sân của khách hàng (`user`).
- `GET /bookings?status=&pitchIds=` — Danh sách đơn đặt sân (`chusan` / `admin`).
- `PATCH /bookings/{id}/status` — Duyệt (`da_duyet`) hoặc từ chối (`tu_choi`) đơn (`chusan` / `admin`).
- `GET/PUT /telegram/admin/config`, `POST /telegram/admin/owners/{ownerId}/reset-token`, `POST /telegram/admin/sync` — Cấu hình Bot & reset token 16 ký tự có cooldown (`admin`).
- `GET /telegram/owner/status`, `POST /telegram/owner/connect-token`, `POST /telegram/owner/verify`, `DELETE /telegram/owner/disconnect` — Kết nối Telegram dùng mã 16 ký tự 1 lần (`chusan` / `admin`).

---

## 🧪 5. KIỂM THỬ TỰ ĐỘNG

| Module | Lệnh kiểm thử | Phạm vi kiểm thử |
|---|---|---|
| `backend/pitchos-auth-service` | `mvn test` (JDK 17) | Login/JWT, khóa tài khoản, RBAC & CRUD người dùng của Admin |
| `backend/pitchos-pitch-service` | `mvn test` (JDK 17) | CRUD sân, phân quyền sở hữu `ownerId`, `ownerPhone`, `/my-pitches`, `/instance-info` |
| `backend/pitchos-booking-service` | `mvn test` (JDK 17) | OpenFeign + WireMock (404/502/503/timeout), Idempotency, Correlation ID, RBAC, Telegram 16-char 1-time token & 429 cooldown |
| `frontend` | `npx tsc --noEmit` & `npx eslint` | Kiểm tra kiểu dữ liệu TypeScript và quy chuẩn React/Next.js |

---

## 🗂️ 6. CẤU TRÚC THƯ MỤC & TÀI LIỆU NHÓM

Toàn bộ tài liệu kế hoạch, phân công nhiệm vụ, kiểm thử và báo cáo đều được tập trung trong thư mục `docs/`:

```text
PitchOS/
├── README.md                          # Tổng quan hệ thống web & hướng dẫn khởi chạy
├── docker-compose.yml                 # Điều phối 9 container (3 MySQL + Eureka + 4 Java + Next.js)
├── .env.example                       # Mẫu biến môi trường (không commit .env thật)
├── frontend/                          # Web App Next.js 16 (App Router, Tailwind CSS)
├── backend/                           # Toàn bộ mã nguồn Backend & CSDL
│   ├── pitchos-service-registry/      #   Eureka Server (:8761)
│   ├── pitchos-auth-service/          #   Auth & User Service (:8081)
│   ├── pitchos-pitch-service/         #   Pitch Provider Service (:8082 & :8084)
│   ├── pitchos-booking-service/       #   Booking Consumer & Telegram Service (:8083)
│   └── pitchos-database/              #   Script SQL khởi tạo 3 CSDL (auth, pitch, booking)
├── postman/collection.json            # Bộ sưu tập Postman kiểm thử toàn hệ thống
├── scripts/                           # Script check-health & test-persistence (.bat / .sh)
└── docs/
    ├── api/api-contract.md            # Hợp đồng REST API toàn hệ thống
    ├── operation/failure-analysis.md  # Phân tích sự cố vận hành
    ├── testing/                       # Biên bản kiểm thử IT, TC, DEP
    ├── kt2/                           # Kế hoạch, phân công 4 thành viên & báo cáo KT2
    │   ├── KE_HOACH_KIEM_TRA_2.md
    │   ├── NHIEM_VU_HOANG.md
    │   ├── NHIEM_VU_LINH.md
    │   ├── NHIEM_VU_NHAT.md
    │   ├── NHIEM_VU_HUNG.md
    │   ├── CAU1_1_NHAT.md ... CAU1_4_HUNG.md
    │   └── PHAN_1_LINH.md ... PHAN_7_HUNG.md
    └── th9-10/                        # Kế hoạch, phân công 4 thành viên & báo cáo TH9–10
        ├── KE_HOACH_TH9_10.md
        ├── NHIEM_VU_TH9_10_HOANG.md
        ├── NHIEM_VU_TH9_10_LINH.md
        ├── NHIEM_VU_TH9_10_NHAT.md
        ├── NHIEM_VU_TH9_10_HUNG.md
        └── 01_TEST_PLAN_HOANG.md ... 06_IMPROVEMENT_HUNG.md
```

### 👥 Phân công thành viên

| Thành viên | Phụ trách chính | Kế hoạch & Nhiệm vụ KT2 | Kế hoạch & Nhiệm vụ TH9–10 |
|---|---|---|---|
| **Hoàng** *(Nhóm trưởng)* | Service Registry, Auth Service, Frontend Next.js | [docs/kt2/NHIEM_VU_HOANG.md](docs/kt2/NHIEM_VU_HOANG.md) | [docs/th9-10/NHIEM_VU_TH9_10_HOANG.md](docs/th9-10/NHIEM_VU_TH9_10_HOANG.md) |
| **Linh** | Pitch Service (2 instances), Dockerfile, `.env.example` | [docs/kt2/NHIEM_VU_LINH.md](docs/kt2/NHIEM_VU_LINH.md) | [docs/th9-10/NHIEM_VU_TH9_10_LINH.md](docs/th9-10/NHIEM_VU_TH9_10_LINH.md) |
| **Nhật** | Booking Service (OpenFeign, Idempotency, Telegram), Postman | [docs/kt2/NHIEM_VU_NHAT.md](docs/kt2/NHIEM_VU_NHAT.md) | [docs/th9-10/NHIEM_VU_TH9_10_NHAT.md](docs/th9-10/NHIEM_VU_TH9_10_NHAT.md) |
| **Hùng** | Docker Compose, MySQL Volumes, Scripts, Giám sát & Phục hồi | [docs/kt2/NHIEM_VU_HUNG.md](docs/kt2/NHIEM_VU_HUNG.md) | [docs/th9-10/NHIEM_VU_TH9_10_HUNG.md](docs/th9-10/NHIEM_VU_TH9_10_HUNG.md) |

---

## 🔒 7. NGUYÊN TẮC BẢO MẬT & VẬN HÀNH

1. **Không commit `.env` thật:** Chỉ commit `.env.example`; mật khẩu DB và `JWT_SECRET` thực tế cấu hình qua môi trường.
2. **Không ghi mật khẩu / token ra log:** `DataInitializer` không in mật khẩu ra console; Telegram Bot Token luôn được ẩn (mask) khi trả về UI.
3. **Non-root Container:** Toàn bộ Dockerfile chạy ứng dụng dưới user không có quyền root (`appuser`).
4. **Không hardcode URL nội bộ:** OpenFeign gọi theo Service ID (`pitchos-pitch-service`), giao tiếp giữa container đi qua `pitchos-network`.
5. **Chống spam & truy cập trái phép:** Reset/tạo token Telegram giới hạn 60s/lần (`429 Retry-After`), token 16 ký tự chỉ dùng đúng 1 lần, Chủ sân chỉ thao tác trên sân của mình (`ownerId`).
