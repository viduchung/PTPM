package com.pitchos.booking.controller;

import com.pitchos.booking.dto.*;
import com.pitchos.booking.service.TelegramNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/telegram")
@RequiredArgsConstructor
public class TelegramController {

    private final TelegramNotificationService telegramService;

    // ===================== ADMIN ENDPOINTS =====================

    /** Admin xem cấu hình Telegram Bot & danh sách trạng thái kết nối các chủ sân. */
    @GetMapping("/admin/config")
    public ResponseEntity<TelegramAdminConfigResponse> getAdminConfig() {
        return ResponseEntity.ok(telegramService.getAdminConfig());
    }

    /** Admin lưu / xác thực Telegram Bot Token và bật/tắt gửi thông báo. */
    @PutMapping("/admin/config")
    public ResponseEntity<TelegramAdminConfigResponse> saveAdminConfig(
            @RequestBody UpdateTelegramConfigRequest request) {
        return ResponseEntity.ok(telegramService.saveAdminConfig(request));
    }

    /** Admin reset token liên kết 16 ký tự mới cho chủ sân (có cooldown delay chống spam -> 429). */
    @PostMapping("/admin/owners/{ownerId}/reset-token")
    public ResponseEntity<TelegramTokenResponse> resetOwnerToken(@PathVariable("ownerId") Long ownerId) {
        return ResponseEntity.ok(telegramService.adminResetOwnerToken(ownerId));
    }

    /** Admin chủ động đồng bộ tin nhắn /start mới từ Telegram ngay lập tức. */
    @PostMapping("/admin/sync")
    public ResponseEntity<Map<String, Object>> syncNow() {
        int linked = telegramService.pollUpdatesNow();
        return ResponseEntity.ok(Map.of("synced", true, "newlyLinked", linked));
    }

    // ===================== OWNER ENDPOINTS =====================

    /** Chủ sân xem trạng thái kết nối Telegram của chính mình. */
    @GetMapping("/owner/status")
    public ResponseEntity<TelegramOwnerStatusResponse> getOwnerStatus(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(telegramService.getOwnerStatus(userId));
    }

    /** Chủ sân bấm "Kết nối thông báo Telegram" -> sinh mã 16 ký tự dùng 1 lần + link t.me. */
    @PostMapping("/owner/connect-token")
    public ResponseEntity<TelegramTokenResponse> createOwnerConnectToken(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(telegramService.generateOwnerConnectToken(userId));
    }

    /** Chủ sân bấm kiểm tra kết nối ngay sau khi nhấn Start trên Telegram. */
    @PostMapping("/owner/verify")
    public ResponseEntity<TelegramOwnerStatusResponse> verifyOwnerConnection(@AuthenticationPrincipal Long userId) {
        telegramService.pollUpdatesNow();
        return ResponseEntity.ok(telegramService.getOwnerStatus(userId));
    }

    /** Chủ sân ngắt kết nối thông báo Telegram. */
    @DeleteMapping("/owner/disconnect")
    public ResponseEntity<Void> disconnectOwner(@AuthenticationPrincipal Long userId) {
        telegramService.disconnectOwner(userId);
        return ResponseEntity.noContent().build();
    }
}
