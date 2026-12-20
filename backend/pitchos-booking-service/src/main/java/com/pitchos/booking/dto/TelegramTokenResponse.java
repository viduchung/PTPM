package com.pitchos.booking.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TelegramTokenResponse {
    private Long ownerId;
    private String token;
    private String deepLink;
    private LocalDateTime expiresAt;
    private long cooldownSeconds;
}
