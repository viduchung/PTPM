package com.pitchos.booking.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pitchos.booking.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Client gọi trực tiếp Telegram Bot API (https://api.telegram.org).
 * Tách riêng thành Spring Bean để dễ mock khi chạy unit/integration test.
 */
@Slf4j
@Component
public class TelegramBotApiClient {

    private static final String TELEGRAM_API_BASE = "https://api.telegram.org";

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public TelegramBotApiClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(5000);
        this.restClient = RestClient.builder()
                .baseUrl(TELEGRAM_API_BASE)
                .requestFactory(factory)
                .build();
    }

    public record BotIdentity(String username, String firstName) {}

    public record TelegramUpdate(long updateId, String chatId, String username, String firstName, String text) {}

    /**
     * Xác thực Bot Token bằng API /getMe và lấy botUsername + botName.
     */
    public BotIdentity getMe(String botToken) {
        try {
            String raw = restClient.get()
                    .uri("/bot{token}/getMe", botToken)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            if (!root.path("ok").asBoolean(false)) {
                throw new BadRequestException("Bot Token Telegram không hợp lệ: " + root.path("description").asText(""));
            }
            JsonNode result = root.path("result");
            String username = result.path("username").asText("");
            String firstName = result.path("first_name").asText("PitchOS Bot");
            if (username.isBlank()) {
                throw new BadRequestException("Không lấy được username của Telegram Bot.");
            }
            return new BotIdentity(username, firstName);
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Xác thực Telegram Bot Token thất bại: {}", ex.getMessage());
            throw new BadRequestException("Bot Token không hợp lệ hoặc không thể kết nối tới Telegram API.");
        }
    }

    /**
     * Đọc các tin nhắn mới gửi tới Bot bằng long-polling (/getUpdates) — hoạt động ngay cả trên localhost.
     */
    public List<TelegramUpdate> getUpdates(String botToken, long offset) {
        List<TelegramUpdate> updates = new ArrayList<>();
        try {
            String raw = restClient.get()
                    .uri("/bot{token}/getUpdates?offset={offset}&timeout=0", botToken, offset)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            if (!root.path("ok").asBoolean(false)) {
                log.warn("Telegram getUpdates trả về ok=false: {}", root.path("description").asText());
                return updates;
            }
            for (JsonNode item : root.path("result")) {
                long updateId = item.path("update_id").asLong(0);
                JsonNode message = item.path("message");
                if (message.isMissingNode()) {
                    updates.add(new TelegramUpdate(updateId, null, null, null, null));
                    continue;
                }
                String chatId = message.path("chat").path("id").asText(null);
                JsonNode from = message.path("from");
                String username = from.path("username").asText(null);
                String firstName = from.path("first_name").asText(null);
                String text = message.path("text").asText(null);
                updates.add(new TelegramUpdate(updateId, chatId, username, firstName, text));
            }
        } catch (Exception ex) {
            log.debug("Lỗi đọc Telegram getUpdates (bỏ qua vòng này): {}", ex.getMessage());
        }
        return updates;
    }

    /**
     * Gửi tin nhắn HTML tới chatId của chủ sân.
     */
    public boolean sendMessage(String botToken, String chatId, String htmlText) {
        try {
            String raw = restClient.post()
                    .uri("/bot{token}/sendMessage", botToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "chat_id", chatId,
                            "text", htmlText,
                            "parse_mode", "HTML"
                    ))
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            return root.path("ok").asBoolean(false);
        } catch (Exception ex) {
            log.warn("Gửi tin nhắn Telegram tới chatId={} thất bại: {}", chatId, ex.getMessage());
            return false;
        }
    }
}
