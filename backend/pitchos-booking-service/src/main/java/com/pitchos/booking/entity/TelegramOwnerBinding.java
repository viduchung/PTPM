package com.pitchos.booking.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "telegram_owner_bindings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TelegramOwnerBinding {

    /** Logical ID của tài khoản chủ sân trong Auth Service. */
    @Id
    @Column(name = "owner_id")
    private Long ownerId;

    @Column(name = "chat_id", length = 64)
    private String chatId;

    @Column(name = "telegram_username", length = 100)
    private String telegramUsername;

    @Column(name = "telegram_first_name", length = 100)
    private String telegramFirstName;

    @Column(nullable = false)
    @Builder.Default
    private Boolean connected = false;

    @Column(name = "connected_at")
    private LocalDateTime connectedAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
