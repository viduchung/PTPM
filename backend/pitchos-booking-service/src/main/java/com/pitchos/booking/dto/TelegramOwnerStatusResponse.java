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
public class TelegramOwnerStatusResponse {
    private boolean botConfigured;
    private String botUsername;
    private String botName;
    private boolean botEnabled;
    private boolean connected;
    private String telegramUsername;
    private String telegramFirstName;
    private LocalDateTime connectedAt;
    private String activeToken;
    private String deepLink;
    private LocalDateTime tokenExpiresAt;
    private long cooldownSeconds;
    private long cooldownRemainingSeconds;
}
