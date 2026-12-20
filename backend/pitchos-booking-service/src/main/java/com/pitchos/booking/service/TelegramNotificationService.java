package com.pitchos.booking.service;

import com.pitchos.booking.client.TelegramBotApiClient;
import com.pitchos.booking.client.TelegramBotApiClient.BotIdentity;
import com.pitchos.booking.client.TelegramBotApiClient.TelegramUpdate;
import com.pitchos.booking.dto.*;
import com.pitchos.booking.entity.TelegramBotSetting;
import com.pitchos.booking.entity.TelegramLinkToken;
import com.pitchos.booking.entity.TelegramOwnerBinding;
import com.pitchos.booking.exception.BadRequestException;
import com.pitchos.booking.exception.TooManyRequestsException;
import com.pitchos.booking.repository.TelegramBotSettingRepository;
import com.pitchos.booking.repository.TelegramLinkTokenRepository;
import com.pitchos.booking.repository.TelegramOwnerBindingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.text.NumberFormat;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class TelegramNotificationService {

    public static final Long SINGLETON_ID = 1L;
    public static final int TOKEN_LENGTH = 16;
    public static final long TOKEN_TTL_MINUTES = 15L;

    /** Bộ ký tự 16 ký tự ngẫu nhiên an toàn cho deep link Telegram (?start=<token>), không chứa ký tự dễ nhầm. */
    private static final String TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final TelegramBotSettingRepository settingRepository;
    private final TelegramOwnerBindingRepository bindingRepository;
    private final TelegramLinkTokenRepository tokenRepository;
    private final TelegramBotApiClient telegramApiClient;

    /** Thời gian chờ (giây) giữa mỗi lần tạo/reset token để chống spam. */
    @Value("${pitchos.telegram.reset-cooldown-seconds:60}")
    private long resetCooldownSeconds;

    @Value("${pitchos.telegram.polling.enabled:true}")
    private boolean pollingEnabled;

    private final Object pollLock = new Object();

    // =========================================================================
    // ADMIN: CẤU HÌNH BOT & RESET TOKEN CHỦ SÂN (CÓ DELAY CHỐNG SPAM)
    // =========================================================================

    @Transactional(readOnly = true)
    public TelegramAdminConfigResponse getAdminConfig() {
        TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID).orElse(null);
        boolean configured = setting != null && setting.getBotToken() != null && !setting.getBotToken().isBlank();
        String botUsername = configured ? setting.getBotUsername() : null;

        Map<Long, TelegramOwnerBinding> bindingMap = new LinkedHashMap<>();
        for (TelegramOwnerBinding b : bindingRepository.findAllByOrderByUpdatedAtDesc()) {
            bindingMap.put(b.getOwnerId(), b);
        }

        Map<Long, TelegramLinkToken> latestTokenByOwner = new LinkedHashMap<>();
        for (TelegramLinkToken t : tokenRepository.findAllByOrderByCreatedAtDesc()) {
            latestTokenByOwner.putIfAbsent(t.getOwnerId(), t);
        }

        Set<Long> allOwnerIds = new LinkedHashSet<>();
        allOwnerIds.addAll(bindingMap.keySet());
        allOwnerIds.addAll(latestTokenByOwner.keySet());

        List<TelegramAdminConfigResponse.OwnerBindingSummary> owners = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();
        for (Long ownerId : allOwnerIds) {
            TelegramOwnerBinding b = bindingMap.get(ownerId);
            TelegramLinkToken latest = latestTokenByOwner.get(ownerId);
            long cooldownRemaining = computeCooldownRemaining(latest, now);
            boolean tokenStillUsable = latest != null && !Boolean.TRUE.equals(latest.getUsed()) && latest.getExpiresAt().isAfter(now);
            owners.add(TelegramAdminConfigResponse.OwnerBindingSummary.builder()
                    .ownerId(ownerId)
                    .connected(b != null && Boolean.TRUE.equals(b.getConnected()))
                    .telegramUsername(b != null ? b.getTelegramUsername() : null)
                    .telegramFirstName(b != null ? b.getTelegramFirstName() : null)
                    .connectedAt(b != null ? b.getConnectedAt() : null)
                    .latestToken(latest != null ? latest.getToken() : null)
                    .latestTokenUsed(latest != null ? latest.getUsed() : null)
                    .latestTokenExpiresAt(latest != null ? latest.getExpiresAt() : null)
                    .deepLink(configured && tokenStillUsable ? buildDeepLink(botUsername, latest.getToken()) : null)
                    .cooldownRemainingSeconds(cooldownRemaining)
                    .build());
        }

        return TelegramAdminConfigResponse.builder()
                .configured(configured)
                .maskedToken(configured ? maskToken(setting.getBotToken()) : null)
                .botUsername(botUsername)
                .botName(configured ? setting.getBotName() : null)
                .enabled(setting != null && Boolean.TRUE.equals(setting.getEnabled()))
                .cooldownSeconds(resetCooldownSeconds)
                .updatedAt(setting != null ? setting.getUpdatedAt() : null)
                .owners(owners)
                .build();
    }

    @Transactional
    public TelegramAdminConfigResponse saveAdminConfig(UpdateTelegramConfigRequest request) {
        TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID)
                .orElseGet(() -> TelegramBotSetting.builder()
                        .id(SINGLETON_ID)
                        .enabled(true)
                        .lastUpdateId(0L)
                        .build());

        String incomingToken = request.getBotToken() != null ? request.getBotToken().trim() : "";
        if (!incomingToken.isEmpty()) {
            BotIdentity identity = telegramApiClient.getMe(incomingToken);
            boolean tokenChanged = !incomingToken.equals(setting.getBotToken());
            setting.setBotToken(incomingToken);
            setting.setBotUsername(identity.username());
            setting.setBotName(identity.firstName());
            if (tokenChanged) {
                setting.setLastUpdateId(0L);
            }
            log.info("Admin đã xác thực & lưu Telegram Bot: @{} ({})", identity.username(), identity.firstName());
        } else if (setting.getBotToken() == null || setting.getBotToken().isBlank()) {
            throw new BadRequestException("Vui lòng nhập Bot Token do @BotFather cung cấp.");
        }

        if (request.getEnabled() != null) {
            setting.setEnabled(request.getEnabled());
        }
        setting.setUpdatedAt(LocalDateTime.now());
        settingRepository.save(setting);
        return getAdminConfig();
    }

    /**
     * Admin reset token kết nối mới cho 1 chủ sân:
     * - Áp dụng delay chống spam (mặc định 60 giây).
     * - Hủy toàn bộ token cũ chưa dùng và ngắt kết nối cũ để bắt buộc kết nối lại bằng mã 16 ký tự mới.
     */
    @Transactional
    public TelegramTokenResponse adminResetOwnerToken(Long ownerId) {
        if (ownerId == null || ownerId <= 0) {
            throw new BadRequestException("Mã chủ sân (ownerId) không hợp lệ.");
        }
        TelegramBotSetting setting = requireConfiguredBot();
        enforceCooldown(ownerId, "Admin reset token");

        // Ngắt liên kết cũ nếu chủ sân đã từng kết nối, buộc xác thực lại bằng token mới
        bindingRepository.findById(ownerId).ifPresent(binding -> {
            binding.setConnected(false);
            binding.setChatId(null);
            binding.setUpdatedAt(LocalDateTime.now());
            bindingRepository.save(binding);
        });

        TelegramLinkToken created = issueOneTimeToken(ownerId, "admin");
        log.info("Admin đã reset token Telegram mới (16 ký tự) cho ownerId={}", ownerId);
        return TelegramTokenResponse.builder()
                .ownerId(ownerId)
                .token(created.getToken())
                .deepLink(buildDeepLink(setting.getBotUsername(), created.getToken()))
                .expiresAt(created.getExpiresAt())
                .cooldownSeconds(resetCooldownSeconds)
                .build();
    }

    // =========================================================================
    // CHỦ SÂN: XEM TRẠNG THÁI, TẠO TOKEN 16 KÝ TỰ (1 LẦN) & KẾT NỐI BOT
    // =========================================================================

    @Transactional(readOnly = true)
    public TelegramOwnerStatusResponse getOwnerStatus(Long ownerId) {
        TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID).orElse(null);
        boolean botConfigured = setting != null && setting.getBotToken() != null && !setting.getBotToken().isBlank();
        String botUsername = botConfigured ? setting.getBotUsername() : null;

        TelegramOwnerBinding binding = bindingRepository.findById(ownerId).orElse(null);
        TelegramLinkToken latest = tokenRepository.findTopByOwnerIdOrderByCreatedAtDesc(ownerId).orElse(null);
        LocalDateTime now = LocalDateTime.now();

        boolean hasActiveUnusedToken = latest != null
                && !Boolean.TRUE.equals(latest.getUsed())
                && latest.getExpiresAt().isAfter(now);

        long cooldownRemaining = computeCooldownRemaining(latest, now);

        return TelegramOwnerStatusResponse.builder()
                .botConfigured(botConfigured)
                .botUsername(botUsername)
                .botName(botConfigured ? setting.getBotName() : null)
                .botEnabled(setting != null && Boolean.TRUE.equals(setting.getEnabled()))
                .connected(binding != null && Boolean.TRUE.equals(binding.getConnected()))
                .telegramUsername(binding != null ? binding.getTelegramUsername() : null)
                .telegramFirstName(binding != null ? binding.getTelegramFirstName() : null)
                .connectedAt(binding != null ? binding.getConnectedAt() : null)
                .activeToken(hasActiveUnusedToken ? latest.getToken() : null)
                .deepLink(botConfigured && hasActiveUnusedToken ? buildDeepLink(botUsername, latest.getToken()) : null)
                .tokenExpiresAt(hasActiveUnusedToken ? latest.getExpiresAt() : null)
                .cooldownSeconds(resetCooldownSeconds)
                .cooldownRemainingSeconds(cooldownRemaining)
                .build();
    }

    /**
     * Chủ sân bấm "Kết nối thông báo Telegram":
     * - Sinh 1 token ngẫu nhiên gồm đúng 16 ký tự (chỉ dùng 1 lần).
     * - Vô hiệu hóa token cũ chưa dùng.
     * - Áp dụng cooldown chống spam.
     */
    @Transactional
    public TelegramTokenResponse generateOwnerConnectToken(Long ownerId) {
        TelegramBotSetting setting = requireConfiguredBot();
        if (!Boolean.TRUE.equals(setting.getEnabled())) {
            throw new BadRequestException("Thông báo Telegram hiện đang được Quản trị viên tạm tắt.");
        }
        enforceCooldown(ownerId, "Tạo mã kết nối Telegram");

        TelegramLinkToken created = issueOneTimeToken(ownerId, "owner");
        log.info("Chủ sân ownerId={} đã tạo token liên kết Telegram 16 ký tự", ownerId);
        return TelegramTokenResponse.builder()
                .ownerId(ownerId)
                .token(created.getToken())
                .deepLink(buildDeepLink(setting.getBotUsername(), created.getToken()))
                .expiresAt(created.getExpiresAt())
                .cooldownSeconds(resetCooldownSeconds)
                .build();
    }

    @Transactional
    public void disconnectOwner(Long ownerId) {
        LocalDateTime now = LocalDateTime.now();
        bindingRepository.findById(ownerId).ifPresent(binding -> {
            binding.setConnected(false);
            binding.setChatId(null);
            binding.setUpdatedAt(now);
            bindingRepository.save(binding);
        });
        invalidateUnusedTokens(ownerId, now);
        log.info("Chủ sân ownerId={} đã ngắt kết nối thông báo Telegram", ownerId);
    }

    // =========================================================================
    // POLLING TELEGRAM UPDATES & XỬ LÝ LỆNH /start <16-CHAR-TOKEN> (DÙNG 1 LẦN)
    // =========================================================================

    @Scheduled(fixedDelayString = "${pitchos.telegram.polling.delay-ms:3000}")
    public void scheduledPoll() {
        if (!pollingEnabled) {
            return;
        }
        pollUpdatesNow();
    }

    /**
     * Đọc các lệnh /start <token> từ Telegram Bot API và ghép chủ sân tương ứng.
     * Trả về số lượng chủ sân vừa kết nối thành công trong lượt quét này.
     */
    public int pollUpdatesNow() {
        synchronized (pollLock) {
            TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID).orElse(null);
            if (setting == null || setting.getBotToken() == null || setting.getBotToken().isBlank()) {
                return 0;
            }
            long currentOffset = setting.getLastUpdateId() != null ? setting.getLastUpdateId() + 1 : 0L;
            List<TelegramUpdate> updates = telegramApiClient.getUpdates(setting.getBotToken(), currentOffset);
            if (updates.isEmpty()) {
                return 0;
            }

            long maxUpdateId = setting.getLastUpdateId() != null ? setting.getLastUpdateId() : 0L;
            int linkedCount = 0;

            for (TelegramUpdate upd : updates) {
                if (upd.updateId() > maxUpdateId) {
                    maxUpdateId = upd.updateId();
                }
                if (upd.text() == null || upd.chatId() == null) {
                    continue;
                }
                String trimmed = upd.text().trim();
                if (trimmed.startsWith("/start")) {
                    String[] parts = trimmed.split("\\s+", 2);
                    if (parts.length == 2 && !parts[1].isBlank()) {
                        boolean linked = consumeStartToken(
                                setting.getBotToken(),
                                parts[1].trim(),
                                upd.chatId(),
                                upd.username(),
                                upd.firstName());
                        if (linked) {
                            linkedCount++;
                        }
                    } else {
                        telegramApiClient.sendMessage(setting.getBotToken(), upd.chatId(),
                                "👋 Xin chào! Để nhận thông báo đặt sân từ <b>PitchOS</b>, hãy bấm nút <b>Kết nối thông báo Telegram</b> trong trang <b>Cài đặt Chủ sân</b>.");
                    }
                }
            }

            setting.setLastUpdateId(maxUpdateId);
            settingRepository.save(setting);
            return linkedCount;
        }
    }

    /**
     * Xác thực và tiêu thụ token 16 ký tự (CHỈ DÙNG ĐÚNG 1 LẦN!).
     */
    @Transactional
    public boolean consumeStartToken(String botToken, String rawToken, String chatId,
                                     String telegramUsername, String telegramFirstName) {
        Optional<TelegramLinkToken> opt = tokenRepository.findByToken(rawToken);
        if (opt.isEmpty()) {
            telegramApiClient.sendMessage(botToken, chatId,
                    "❌ Mã kết nối không tồn tại hoặc không hợp lệ. Vui lòng tạo mã mới trong trang <b>Cài đặt Chủ sân</b> trên PitchOS.");
            return false;
        }

        TelegramLinkToken linkToken = opt.get();
        LocalDateTime now = LocalDateTime.now();

        // Quy tắc cốt lõi: mỗi token chỉ kết nối được ĐÚNG 1 LẦN!
        if (Boolean.TRUE.equals(linkToken.getUsed())) {
            log.warn("Từ chối tái sử dụng token Telegram đã dùng: token={} ownerId={}", rawToken, linkToken.getOwnerId());
            telegramApiClient.sendMessage(botToken, chatId,
                    "⚠️ <b>Mã kết nối này đã được sử dụng!</b>\nMỗi mã 16 ký tự chỉ kết nối được <b>1 lần duy nhất</b>. Vui lòng tạo mã mới trong phần Cài đặt Chủ sân hoặc nhờ Admin reset.");
            return false;
        }

        if (linkToken.getExpiresAt().isBefore(now)) {
            linkToken.setUsed(true);
            linkToken.setUsedAt(now);
            tokenRepository.save(linkToken);
            telegramApiClient.sendMessage(botToken, chatId,
                    "⏳ Mã kết nối đã hết hạn (15 phút). Vui lòng tạo mã mới trong trang <b>Cài đặt Chủ sân</b> trên PitchOS.");
            return false;
        }

        // Đánh dấu đã sử dụng ngay lập tức (one-time)
        linkToken.setUsed(true);
        linkToken.setUsedAt(now);
        tokenRepository.save(linkToken);

        TelegramOwnerBinding binding = bindingRepository.findById(linkToken.getOwnerId())
                .orElseGet(() -> TelegramOwnerBinding.builder().ownerId(linkToken.getOwnerId()).build());
        binding.setChatId(chatId);
        binding.setTelegramUsername(telegramUsername);
        binding.setTelegramFirstName(telegramFirstName);
        binding.setConnected(true);
        binding.setConnectedAt(now);
        binding.setUpdatedAt(now);
        bindingRepository.save(binding);

        log.info("Đã liên kết Telegram thành công: ownerId={} <-> chatId={} (@{})",
                linkToken.getOwnerId(), chatId, telegramUsername);

        telegramApiClient.sendMessage(botToken, chatId,
                "✅ <b>Kết nối PitchOS thành công!</b>\n"
                        + "Tài khoản Chủ sân <b>#" + linkToken.getOwnerId() + "</b> đã sẵn sàng nhận thông báo tức thì mỗi khi có khách đặt sân.");
        return true;
    }

    // =========================================================================
    // GỬI THÔNG BÁO TỰ ĐỘNG KHI CÓ ĐƠN ĐẶT SÂN MỚI
    // =========================================================================

    @Async
    public void notifyOwnerNewBooking(BookingResponse booking, PitchResponseDTO pitch) {
        try {
            if (booking == null || pitch == null || pitch.getOwnerId() == null) {
                return;
            }
            TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID).orElse(null);
            if (setting == null || !Boolean.TRUE.equals(setting.getEnabled())
                    || setting.getBotToken() == null || setting.getBotToken().isBlank()) {
                return;
            }
            TelegramOwnerBinding binding = bindingRepository.findById(pitch.getOwnerId()).orElse(null);
            if (binding == null || !Boolean.TRUE.equals(binding.getConnected())
                    || binding.getChatId() == null || binding.getChatId().isBlank()) {
                log.debug("Chủ sân ownerId={} chưa kết nối Telegram -> bỏ qua gửi thông báo đơn #{}",
                        pitch.getOwnerId(), booking.getId());
                return;
            }

            String pitchName = escapeHtml(pitch.getName() != null ? pitch.getName() : ("Sân #" + booking.getPitchId()));
            String dateStr = booking.getStartTime() != null ? booking.getStartTime().format(DATE_FMT) : "";
            String timeStr = (booking.getStartTime() != null && booking.getEndTime() != null)
                    ? booking.getStartTime().format(TIME_FMT) + " - " + booking.getEndTime().format(TIME_FMT)
                    : "";
            String priceStr = formatVnd(booking.getTotalPrice());

            String msg = "⚽ <b>ĐƠN ĐẶT SÂN MỚI #" + booking.getId() + "</b>\n"
                    + "🏟️ <b>Sân:</b> " + pitchName + "\n"
                    + "📅 <b>Ngày:</b> " + dateStr + "\n"
                    + "🕒 <b>Khung giờ:</b> " + timeStr + "\n"
                    + "💰 <b>Tổng tiền:</b> " + priceStr + "\n"
                    + "👤 <b>Khách hàng:</b> #" + booking.getUserId() + "\n"
                    + "📌 <b>Trạng thái:</b> Chờ duyệt\n\n"
                    + "👉 Vào mục <b>Duyệt đơn</b> trên PitchOS để xác nhận hoặc từ chối.";

            boolean sent = telegramApiClient.sendMessage(setting.getBotToken(), binding.getChatId(), msg);
            log.info("Thông báo Telegram đơn #{} tới chủ sân #{} (chatId={}): {}",
                    booking.getId(), pitch.getOwnerId(), binding.getChatId(), sent ? "THÀNH CÔNG" : "THẤT BẠI");
        } catch (Exception ex) {
            // Không bao giờ để lỗi Telegram ảnh hưởng luồng đặt sân
            log.warn("Lỗi không mong muốn khi gửi thông báo Telegram đơn #{}: {}",
                    booking != null ? booking.getId() : null, ex.getMessage());
        }
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private TelegramBotSetting requireConfiguredBot() {
        TelegramBotSetting setting = settingRepository.findById(SINGLETON_ID).orElse(null);
        if (setting == null || setting.getBotToken() == null || setting.getBotToken().isBlank()
                || setting.getBotUsername() == null || setting.getBotUsername().isBlank()) {
            throw new BadRequestException("Quản trị viên chưa cấu hình Telegram Bot Token trong Cài đặt Admin.");
        }
        return setting;
    }

    private void enforceCooldown(Long ownerId, String actionLabel) {
        if (resetCooldownSeconds <= 0) {
            return;
        }
        Optional<TelegramLinkToken> latestOpt = tokenRepository.findTopByOwnerIdOrderByCreatedAtDesc(ownerId);
        if (latestOpt.isEmpty()) {
            return;
        }
        long remaining = computeCooldownRemaining(latestOpt.get(), LocalDateTime.now());
        if (remaining > 0) {
            throw new TooManyRequestsException(
                    actionLabel + " quá nhanh! Vui lòng chờ " + remaining + " giây trước khi tạo/reset token mới để tránh spam.",
                    remaining);
        }
    }

    private long computeCooldownRemaining(TelegramLinkToken latest, LocalDateTime now) {
        if (latest == null || latest.getCreatedAt() == null || resetCooldownSeconds <= 0) {
            return 0L;
        }
        long elapsed = Duration.between(latest.getCreatedAt(), now).getSeconds();
        return Math.max(0L, resetCooldownSeconds - elapsed);
    }

    private TelegramLinkToken issueOneTimeToken(Long ownerId, String createdBy) {
        LocalDateTime now = LocalDateTime.now();
        invalidateUnusedTokens(ownerId, now);

        String token = generateRandomToken16();
        TelegramLinkToken entity = TelegramLinkToken.builder()
                .ownerId(ownerId)
                .token(token)
                .used(false)
                .expiresAt(now.plusMinutes(TOKEN_TTL_MINUTES))
                .createdBy(createdBy)
                .createdAt(now)
                .build();
        return tokenRepository.save(entity);
    }

    private void invalidateUnusedTokens(Long ownerId, LocalDateTime now) {
        List<TelegramLinkToken> activeTokens = tokenRepository.findByOwnerIdAndUsedFalse(ownerId);
        if (!activeTokens.isEmpty()) {
            for (TelegramLinkToken t : activeTokens) {
                t.setUsed(true);
                t.setUsedAt(now);
            }
            tokenRepository.saveAll(activeTokens);
        }
    }

    /** Sinh chuỗi ngẫu nhiên đúng 16 ký tự bằng SecureRandom. */
    public String generateRandomToken16() {
        StringBuilder sb = new StringBuilder(TOKEN_LENGTH);
        for (int i = 0; i < TOKEN_LENGTH; i++) {
            sb.append(TOKEN_ALPHABET.charAt(SECURE_RANDOM.nextInt(TOKEN_ALPHABET.length())));
        }
        return sb.toString();
    }

    private String buildDeepLink(String botUsername, String token) {
        return "https://t.me/" + botUsername + "?start=" + token;
    }

    private String maskToken(String token) {
        if (token == null || token.length() <= 10) {
            return "****";
        }
        return token.substring(0, 6) + "••••••••" + token.substring(token.length() - 4);
    }

    private String formatVnd(BigDecimal amount) {
        if (amount == null) return "0 ₫";
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        nf.setMaximumFractionDigits(0);
        return nf.format(amount) + " ₫";
    }

    private String escapeHtml(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
