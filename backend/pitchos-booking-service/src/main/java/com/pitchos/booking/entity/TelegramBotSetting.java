package com.pitchos.booking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "telegram_bot_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TelegramBotSetting {

    @Id
    private Long id; // Luôn dùng 1L (singleton cấu hình toàn hệ thống)

    @Column(name = "bot_token", length = 255)
    private String botToken;

    @Column(name = "bot_username", length = 100)
    private String botUsername;

    @Column(name = "bot_name", length = 150)
    private String botName;

    @Column(nullable = false)
    @Builder.Default
    private Boolean enabled = true;

    @Column(name = "last_update_id", nullable = false)
    @Builder.Default
    private Long lastUpdateId = 0L;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
