# Booking Service (`pitchos-booking-service`, Cổng 8083) — Bài kiểm tra số 2 (TX2)

> **Vai trò:** Consumer gọi `pitchos-pitch-service` qua Eureka Service ID + OpenFeign, chống đặt trùng theo sân, kiểm tra dữ liệu Provider và xử lý lỗi tích hợp.  
> **Cơ sở dữ liệu:** `pitchos_booking_db` (Container `mysql-booking`, lưu bền vững bằng Named Volume `mysql_booking_data`).

## 1. Thay đổi chính ở KT2

| Hạng mục | KT2 (TX2) |
|---|---|
| Gọi Provider | `@FeignClient(name = "pitchos-pitch-service")` — gọi qua Service ID, không dùng URL cứng |
| Định vị dịch vụ | Tra cứu danh bạ Eureka (`EUREKA_URL`) |
| Cân bằng tải | Spring Cloud LoadBalancer, Round-Robin trên 2 instance Pitch (`8082` & `8084`) |
| Kiểm tra dữ liệu Provider | Kiểm tra `pricePerHour` null / `<= 0` → **502 Bad Gateway**; sân không `hoat_dong` → **400 Bad Request** |
| Giám sát | Spring Boot Actuator: `/actuator/health`, `/actuator/info` (`show-details=never`) |
| Triển khai | `Dockerfile` multi-stage chạy user thường `appuser`, có `HEALTHCHECK` |
| Kiểm thử | 17 ca test tự động (`mvn test`) + bộ sưu tập chung [`postman/collection.json`](../postman/collection.json) |

## 2. Cấu trúc mã nguồn

```text
pitchos-booking-service/
├── Dockerfile                                  # Multi-stage, không chạy root, có HEALTHCHECK
├── .dockerignore
├── pom.xml                                     # Eureka Client, OpenFeign, Actuator, H2 & Security Test
└── src/
    ├── main/java/com/pitchos/booking/
    │   ├── client/PitchClient.java             # OpenFeign gọi theo Service ID + getInstanceInfo()
    │   ├── client/PitchGateway.java            # Hết instance Eureka → 503 (không để lọt 500)
    │   ├── client/CustomErrorDecoder.java      # Phân biệt 404 nghiệp vụ và 404 hạ tầng
    │   ├── controller/BookingController.java   # API đặt sân, my-bookings, PATCH status, GET /pitch-instance
    │   ├── exception/BadGatewayException.java  # 502 khi đơn giá Provider không hợp lệ
    │   ├── exception/ServiceUnavailableException.java  # 503 khi hết instance Provider
    │   ├── exception/GlobalExceptionHandler.java       # Chuẩn hóa lỗi 400/404/502/503
    │   ├── security/SecurityConfig.java        # permitAll cho /actuator/health, /actuator/info, /pitch-instance
    │   └── service/BookingService.java         # Nghiệp vụ đặt sân, validateProviderData(), getServingPitchInstance()
    ├── main/resources/application.properties   # Cấu hình MySQL, Eureka, OpenFeign Timeout (2s/3s), Actuator
    └── test/java/com/pitchos/booking/          # Bộ kiểm thử IT01-IT07, RBAC, CustomErrorDecoder (17 ca)
```

## 3. Tài liệu KT2 & Cách chạy

* **Tài liệu:** [`docs/kt2/CAU1_1_NHAT.md`](../docs/kt2/CAU1_1_NHAT.md) · [`docs/kt2/PHAN_3_NHAT.md`](../docs/kt2/PHAN_3_NHAT.md) · [`docs/api/api-contract.md`](../docs/api/api-contract.md) · [`docs/testing/integration-test.md`](../docs/testing/integration-test.md) · [`postman/collection.json`](../postman/collection.json)

```bash
# Cách 1 - Khởi chạy toàn hệ thống bằng Docker Compose
docker compose up -d

# Cách 2 - Chạy riêng khi lập trình (cần Eureka Server :8761 và Pitch Service đang chạy)
cd pitchos-booking-service
mvn spring-boot:run

# Chạy 17 ca test tự động (H2 in-memory, không cần MySQL/Eureka/Pitch Service)
mvn test
```

## 4. Mã lỗi tích hợp chuẩn hóa

| Mã lỗi | Ý nghĩa |
| :---: | :--- |
| `400` | Dữ liệu đầu vào sai (`endTime <= startTime`), trùng lịch hoặc sân đang `bao_tri` |
| `404` | `pitchId` không tồn tại trên Pitch Service hoặc không tìm thấy đơn đặt |
| `502` | Provider trả `200` nhưng `pricePerHour` null hoặc `<= 0` |
| `503` | Provider tắt / quá thời gian chờ (`2s`/`3s`) / Eureka không còn instance nào của `pitchos-pitch-service` |
