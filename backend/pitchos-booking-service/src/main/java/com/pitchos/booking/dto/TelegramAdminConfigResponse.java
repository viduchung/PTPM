package com.pitchos.booking.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TelegramAdminConfigResponse {
    private boolean configured;
    private String maskedToken;
    private String botUsername;
    private String botName;
    private boolean enabled;
    private long cooldownSeconds;
    private LocalDateTime updatedAt;
    private List<OwnerBindingSummary> owners;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OwnerBindingSummary {
        private Long ownerId;
        private boolean connected;
        private String telegramUsername;
        private String telegramFirstName;
        private LocalDateTime connectedAt;
        private String latestToken;
        private Boolean latestTokenUsed;
        private LocalDateTime latestTokenExpiresAt;
        private String deepLink;
        private long cooldownRemainingSeconds;
    }
}
