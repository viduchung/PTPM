package com.pitchos.pitch.service;

import com.pitchos.pitch.dto.CreatePitchRequest;
import com.pitchos.pitch.dto.PitchResponse;
import com.pitchos.pitch.dto.UpdatePitchStatusRequest;
import com.pitchos.pitch.entity.Pitch;
import com.pitchos.pitch.entity.PitchStatus;
import com.pitchos.pitch.entity.PitchType;
import com.pitchos.pitch.exception.ResourceNotFoundException;
import com.pitchos.pitch.repository.PitchRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class PitchService {

    private static final Logger log = LoggerFactory.getLogger(PitchService.class);

    private final PitchRepository pitchRepository;

    @Value("${INSTANCE_ID:${pitchos.instance-id:pitch-default}}")
    private String instanceId;

    @Value("${pitchos.test.delay.enabled:false}")
    private boolean testDelayEnabled;

    @Value("${pitchos.test.delay.ms:0}")
    private long testDelayMs;

    public PitchService(PitchRepository pitchRepository) {
        this.pitchRepository = pitchRepository;
    }

    /**
     * Lấy danh sách sân bóng (hỗ trợ lọc theo loại sân và trạng thái)
     */
    @Transactional(readOnly = true)
    public List<PitchResponse> getAllPitches(PitchType pitchType, PitchStatus status) {
        log.info("[{}] Lấy danh sách sân bóng - filter pitchType: {}, status: {}", instanceId, pitchType, status);
        List<Pitch> pitches;

        if (pitchType != null && status != null) {
            pitches = pitchRepository.findByPitchTypeAndStatus(pitchType, status);
        } else if (pitchType != null) {
            pitches = pitchRepository.findByPitchType(pitchType);
        } else if (status != null) {
            pitches = pitchRepository.findByStatus(status);
        } else {
            pitches = pitchRepository.findAll();
        }

        return pitches.stream()
                .map(PitchResponse::fromEntity)
                .toList();
    }

    /**
     * Tra cứu chi tiết sân bóng theo ID (cho khách hàng và Booking Service gọi FeignClient)
     */
    @Transactional(readOnly = true)
    public PitchResponse getPitchById(Long id) {
        log.info("[{}] Tra cứu chi tiết sân bóng ID: {}", instanceId, id);
        simulateTestDelayIfEnabled(id);
        Pitch pitch = pitchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sân bóng với mã ID: " + id));
        return PitchResponse.fromEntity(pitch);
    }

    /**
     * Mô phỏng Provider phản hồi chậm CHỈ DÀNH CHO KIỂM THỬ Kịch bản 4 (TH9–10).
     * Mặc định luôn tắt (pitchos.test.delay.enabled=false, pitchos.test.delay.ms=0).
     */
    private void simulateTestDelayIfEnabled(Long pitchId) {
        if (!testDelayEnabled || testDelayMs <= 0) {
            return;
        }
        log.warn("[TEST-ONLY DELAY] Simulating slow provider on instance={} delay={}ms for pitchId={}",
                instanceId, testDelayMs, pitchId);
        try {
            Thread.sleep(testDelayMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("[TEST-ONLY DELAY] Interrupted during simulated delay on instance={} pitchId={}",
                    instanceId, pitchId);
        }
    }

    /**
     * Thêm mới một sân bóng (yêu cầu quyền chusan hoặc admin)
     */
    @Transactional
    public PitchResponse createPitch(CreatePitchRequest request) {
        log.info("[{}] Thêm mới sân bóng: {}", instanceId, request.getName());

        Pitch pitch = Pitch.builder()
                .name(request.getName().trim())
                .pitchType(request.getPitchType())
                .pricePerHour(request.getPricePerHour())
                .address(request.getAddress().trim())
                .thumbnailUrl(request.getThumbnailUrl())
                .googleMapUrl(request.getGoogleMapUrl())
                .status(PitchStatus.hoat_dong) // Mặc định sân mới tạo sẽ ở trạng thái hoạt động
                .build();

        Pitch saved = pitchRepository.save(pitch);
        log.info("[{}] Đã tạo thành công sân bóng ID: {}", instanceId, saved.getId());
        return PitchResponse.fromEntity(saved);
    }

    /**
     * Cập nhật trạng thái sân bóng (hoat_dong hoặc bao_tri)
     */
    @Transactional
    public PitchResponse updatePitchStatus(Long id, UpdatePitchStatusRequest request) {
        log.info("[{}] Cập nhật trạng thái sân ID: {} sang {}", instanceId, id, request.getStatus());
        Pitch pitch = pitchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sân bóng với mã ID: " + id));

        pitch.setStatus(request.getStatus());
        Pitch updated = pitchRepository.save(pitch);
        log.info("[{}] Đã cập nhật trạng thái sân ID: {} thành công", instanceId, updated.getId());
        return PitchResponse.fromEntity(updated);
    }
}
