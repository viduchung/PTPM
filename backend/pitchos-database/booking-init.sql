-- ====================================================================
-- MICROSERVICE 3: BOOKING SERVICE (Port 8083) - DOCKER INIT SCRIPT
-- Cơ sở dữ liệu: pitchos_booking_db
-- Phụ trách: HÙNG (Database Administrator)
-- ====================================================================

-- Ép charset client về UTF-8 khi nạp seed (tránh double-encode tiếng Việt)
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS pitchos_booking_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE pitchos_booking_db;

DROP TABLE IF EXISTS bookings;

CREATE TABLE bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    
    -- ⚠️ TRIẾT LÝ DATABASE-PER-SERVICE:
    -- Chỉ lưu Logical ID dạng số nguyên (BIGINT), không tạo Foreign Key vật lý ràng buộc chéo!
    user_id BIGINT NOT NULL,        -- ID người dùng đặt sân (logic từ pitchos_user_db)
    pitch_id BIGINT NOT NULL,       -- ID sân bóng (logic từ pitchos_pitch_db)
    
    start_time DATETIME NOT NULL,   -- Thời gian bắt đầu đá
    end_time DATETIME NOT NULL,     -- Thời gian kết thúc đá
    total_price DECIMAL(12, 2) NOT NULL, -- Tổng tiền thuê = số giờ * giá sân
    
    status ENUM('cho_duyet', 'da_duyet', 'tu_choi') NOT NULL DEFAULT 'cho_duyet',

    -- TH9-10 (Kich ban 5 - Idempotency / MT4):
    -- Khoa chong trung yeu cau dat san khi client gui lap (retry/double-submit).
    -- Cho phep NULL voi client cu khong gui header Idempotency-Key; trong MySQL,
    -- UNIQUE KEY cho phep nhieu gia tri NULL nhung chan tuyet doi 2 don trung cung 1 khoa.
    idempotency_key VARCHAR(100) NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Danh index logic de toi uu hoa truy van kiem tra trung lich:
    INDEX idx_booking_pitch_time (pitch_id, start_time, end_time, status),

    -- Rang buoc duy nhat tang CSDL chong race condition khi 2 request lap den dong thoi:
    UNIQUE KEY uq_booking_idempotency_key (idempotency_key)
);

-- Không nạp đơn đặt mẫu: dữ liệu sân demo đã được thay bằng 148 sân thật,
-- nên đơn mẫu cũ (trỏ pitch_id = 1) không còn ý nghĩa. Đơn sẽ do người dùng tạo từ ứng dụng.

-- ====================================================================
-- CẤU HÌNH TELEGRAM BOT & KẾT NỐI THÔNG BÁO CHO CHỦ SÂN
-- ====================================================================
CREATE TABLE IF NOT EXISTS telegram_bot_settings (
    id BIGINT PRIMARY KEY,
    bot_token VARCHAR(255),
    bot_username VARCHAR(100),
    bot_name VARCHAR(150),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_update_id BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telegram_owner_bindings (
    owner_id BIGINT PRIMARY KEY,
    chat_id VARCHAR(64),
    telegram_username VARCHAR(100),
    telegram_first_name VARCHAR(100),
    connected BOOLEAN NOT NULL DEFAULT FALSE,
    connected_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telegram_link_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    owner_id BIGINT NOT NULL,
    token VARCHAR(16) NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMP NULL,
    expires_at TIMESTAMP NOT NULL,
    created_by VARCHAR(30),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tg_link_token (token),
    INDEX idx_tg_token_owner (owner_id, created_at)
);
