# PitchOS Frontend (Next.js 16 — App Router)

Giao diện người dùng cho hệ thống đặt sân bóng trực tuyến **PitchOS**, kết nối trực tiếp qua CORS với 3 dịch vụ Backend:
- **Auth Service:** `NEXT_PUBLIC_AUTH_API_URL` (mặc định `http://localhost:8081/api/v1`)
- **Pitch Service:** `NEXT_PUBLIC_PITCH_API_URL` (mặc định `http://localhost:8082/api/v1`)
- **Booking Service:** `NEXT_PUBLIC_BOOKING_API_URL` (mặc định `http://localhost:8083/api/v1`)

## 1. Chạy phát triển cục bộ (Dev)
```bash
copy .env.local.example .env.local
npm install
npm run dev
```
Truy cập `http://localhost:3000`.

## 2. Tài khoản dùng thử (mật khẩu `123456`)
- Khách hàng: `user` (đặt sân có `Idempotency-Key`, xem lịch sử `/lich-su`, hồ sơ `/ho-so`)
- Chủ sân: `chusan` (quản lý sân `/chu-san/san`, duyệt đơn `/chu-san/don-dat`)
- Quản trị viên: `admin` (quản lý sân `/quan-tri/san`, tài khoản `/quan-tri/khach-hang`, duyệt đơn `/quan-tri/don-dat`)

## 3. Triển khai bằng Docker Compose
Tại thư mục gốc dự án:
```bash
docker compose up -d --build
```
Lưu ý: khi thay đổi `FE_*_API_URL` trong `.env`, bắt buộc build lại image `pitchos-frontend` vì Next.js nhúng biến `NEXT_PUBLIC_*` vào bundle lúc build.
