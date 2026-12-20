package com.pitchos.booking.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UpdateTelegramConfigRequest {
    /** Bot token từ @BotFather. Có thể bỏ trống nếu chỉ muốn bật/tắt thông báo mà giữ nguyên token cũ. */
    private String botToken;
    /** Bật/tắt gửi thông báo Telegram toàn hệ thống. */
    private Boolean enabled;
}
