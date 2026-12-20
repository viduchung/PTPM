package com.pitchos.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pitchos.booking.client.PitchClient;
import com.pitchos.booking.client.TelegramBotApiClient;
import com.pitchos.booking.client.TelegramBotApiClient.BotIdentity;
import com.pitchos.booking.client.TelegramBotApiClient.TelegramUpdate;
import com.pitchos.booking.dto.BookingResponse;
import com.pitchos.booking.dto.PitchResponseDTO;
import com.pitchos.booking.entity.BookingStatus;
import com.pitchos.booking.repository.TelegramBotSettingRepository;
import com.pitchos.booking.repository.TelegramLinkTokenRepository;
import com.pitchos.booking.repository.TelegramOwnerBindingRepository;
import com.pitchos.booking.service.TelegramNotificationService;
import com.pitchos.booking.support.TestTokens;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Telegram Bot Notification: Admin config, 16-char one-time token, anti-spam delay & booking alert")
class TelegramNotificationTest {

    private static final String FAKE_BOT_TOKEN = "123456789:AAFakeBotTokenForTestingPitchOS";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TelegramNotificationService telegramService;

    @Autowired
    private TelegramBotSettingRepository settingRepository;

    @Autowired
    private TelegramOwnerBindingRepository bindingRepository;

    @Autowired
    private TelegramLinkTokenRepository tokenRepository;

    @MockBean
    private TelegramBotApiClient telegramApiClient;

    @MockBean
    private PitchClient pitchClient;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        tokenRepository.deleteAll();
        bindingRepository.deleteAll();
        settingRepository.deleteAll();

        when(telegramApiClient.getMe(FAKE_BOT_TOKEN))
                .thenReturn(new BotIdentity("PitchOSNotifyBot", "PitchOS Notify"));
        when(telegramApiClient.sendMessage(anyString(), anyString(), anyString())).thenReturn(true);
    }

    @Test
    @DisplayName("RBAC: chi admin duoc cau hinh bot, chi chusan/admin duoc ket noi Telegram")
    void rbacEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/telegram/admin/config"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/telegram/admin/config")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(2L, "chusan")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/telegram/owner/status")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(3L, "user")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/telegram/owner/status")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(2L, "chusan")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.botConfigured").value(false));
    }

    @Test
    @DisplayName("Full flow: Admin cau hinh bot -> Chu san tao token 16 ky tu -> /start ket noi 1 lan duy nhat -> Tai su dung bi tu choi")
    void oneTimeToken16CharsAndStrictSingleUse() throws Exception {
        // 1. Admin luu Bot Token
        mockMvc.perform(put("/api/v1/telegram/admin/config")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(1L, "admin"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"botToken\":\"" + FAKE_BOT_TOKEN + "\",\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configured").value(true))
                .andExpect(jsonPath("$.botUsername").value("PitchOSNotifyBot"))
                .andExpect(jsonPath("$.enabled").value(true));

        // 2. Chu san (ownerId=2) bam nut ket noi -> sinh token dung 16 ky tu ngau nhien
        MvcResult tokenRes = mockMvc.perform(post("/api/v1/telegram/owner/connect-token")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(2L, "chusan")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerId").value(2))
                .andReturn();

        JsonNode json = objectMapper.readTree(tokenRes.getResponse().getContentAsString());
        String token = json.get("token").asText();
        String deepLink = json.get("deepLink").asText();

        assertThat(token).hasSize(16).matches("^[A-Za-z0-9]{16}$");
        assertThat(deepLink).isEqualTo("https://t.me/PitchOSNotifyBot?start=" + token);

        // 3. Lan 1: Chu san bam /start <token> tren Telegram -> ket noi thanh cong
        when(telegramApiClient.getUpdates(eq(FAKE_BOT_TOKEN), anyLong()))
                .thenReturn(List.of(new TelegramUpdate(1001L, "chat-owner-2", "chusan_tg", "Chu San", "/start " + token)));

        mockMvc.perform(post("/api/v1/telegram/owner/verify")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(2L, "chusan")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.connected").value(true))
                .andExpect(jsonPath("$.telegramUsername").value("chusan_tg"))
                .andExpect(jsonPath("$.activeToken").doesNotExist());

        // 4. Lan 2: Ke khac hoac chu san bam lai DUNG token 16 ky tu do -> PHAI BI TU CHOI!
        boolean reused = telegramService.consumeStartToken(
                FAKE_BOT_TOKEN, token, "chat-attacker-999", "attacker", "Hacker");
        assertThat(reused).isFalse();

        // Chat ID van giu nguyen cua chu san that, khong bi ghi de boi attacker
        assertThat(bindingRepository.findById(2L).orElseThrow().getChatId()).isEqualTo("chat-owner-2");
    }

    @Test
    @DisplayName("Admin reset token 16 ky tu moi co delay chong spam (429 Too Many Requests + Retry-After)")
    void adminResetTokenHasAntiSpamDelay() throws Exception {
        // Admin cau hinh bot
        mockMvc.perform(put("/api/v1/telegram/admin/config")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(1L, "admin"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"botToken\":\"" + FAKE_BOT_TOKEN + "\",\"enabled\":true}"))
                .andExpect(status().isOk());

        // Lan 1: Admin reset token cho ownerId=10 -> 200 OK + token 16 ky tu
        MvcResult firstReset = mockMvc.perform(post("/api/v1/telegram/admin/owners/10/reset-token")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(1L, "admin")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerId").value(10))
                .andReturn();

        String firstToken = objectMapper.readTree(firstReset.getResponse().getContentAsString()).get("token").asText();
        assertThat(firstToken).hasSize(16);

        // Lan 2 ngay lap tuc trong thoi gian delay 60s -> 429 Too Many Requests + header Retry-After
        mockMvc.perform(post("/api/v1/telegram/admin/owners/10/reset-token")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(1L, "admin")))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429));
    }

    @Test
    @DisplayName("Gui thong bao Telegram tu dong cho chu san khi co don dat san moi")
    void notifyOwnerOnNewBooking() throws Exception {
        // Cau hinh bot & ket noi ownerId=2
        mockMvc.perform(put("/api/v1/telegram/admin/config")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(1L, "admin"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"botToken\":\"" + FAKE_BOT_TOKEN + "\",\"enabled\":true}"))
                .andExpect(status().isOk());

        MvcResult tokenRes = mockMvc.perform(post("/api/v1/telegram/owner/connect-token")
                        .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(2L, "chusan")))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(tokenRes.getResponse().getContentAsString()).get("token").asText();
        telegramService.consumeStartToken(FAKE_BOT_TOKEN, token, "chat-owner-2", "chusan_tg", "Chu San");

        reset(telegramApiClient);
        when(telegramApiClient.sendMessage(anyString(), anyString(), anyString())).thenReturn(true);

        BookingResponse booking = BookingResponse.builder()
                .id(88L)
                .userId(3L)
                .pitchId(1L)
                .startTime(LocalDateTime.of(2027, 6, 10, 18, 0))
                .endTime(LocalDateTime.of(2027, 6, 10, 19, 30))
                .totalPrice(new BigDecimal("525000"))
                .status(BookingStatus.cho_duyet)
                .build();
        PitchResponseDTO pitch = new PitchResponseDTO(1L, "Sân Bóng Hà Trì", new BigDecimal("350000"), "hoat_dong", 2L);

        // Goi truc tiep (cho async hoan tat bang timeout)
        telegramService.notifyOwnerNewBooking(booking, pitch);

        ArgumentCaptor<String> msgCaptor = ArgumentCaptor.forClass(String.class);
        verify(telegramApiClient, timeout(3000)).sendMessage(eq(FAKE_BOT_TOKEN), eq("chat-owner-2"), msgCaptor.capture());
        assertThat(msgCaptor.getValue())
                .contains("#88")
                .contains("Sân Bóng Hà Trì")
                .contains("10/06/2027")
                .contains("18:00 - 19:30");
    }
}
