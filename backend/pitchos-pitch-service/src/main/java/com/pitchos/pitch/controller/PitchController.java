package com.pitchos.pitch.controller;

import com.pitchos.pitch.dto.CreatePitchRequest;
import com.pitchos.pitch.dto.ErrorResponse;
import com.pitchos.pitch.dto.PitchResponse;
import com.pitchos.pitch.dto.UpdatePitchRequest;
import com.pitchos.pitch.dto.UpdatePitchStatusRequest;
import com.pitchos.pitch.entity.PitchStatus;
import com.pitchos.pitch.entity.PitchType;
import com.pitchos.pitch.service.PitchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/v1/pitches")
@Tag(name = "1. Quản lý Sân bóng (Pitch Management)", description = "Các API tra cứu, thêm mới và cập nhật trạng thái sân bóng đá mini")
public class PitchController {

    private static final Logger log = LoggerFactory.getLogger(PitchController.class);

    private final PitchService pitchService;

    @Value("${INSTANCE_ID:${pitchos.instance-id:pitch-default}}")
    private String instanceId;

    public PitchController(PitchService pitchService) {
        this.pitchService = pitchService;
    }

    @Operation(summary = "Lấy danh sách sân bóng công khai",
               description = "Khách hàng và chủ sân có thể xem danh sách tất cả các sân bóng. Hỗ trợ lọc theo loại sân (san_5, san_7, san_10) và trạng thái (hoat_dong, bao_tri).")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "Lấy danh sách sân thành công",
                    content = @Content(mediaType = "application/json",
                            array = @ArraySchema(schema = @Schema(implementation = PitchResponse.class))))
    })
    @GetMapping
    public ResponseEntity<List<PitchResponse>> getAllPitches(
            @Parameter(description = "Loại sân cần lọc: san_5, san_7, san_10")
            @RequestParam(required = false) PitchType pitchType,
            @Parameter(description = "Trạng thái hoạt động: hoat_dong, bao_tri")
            @RequestParam(required = false) PitchStatus status) {

        log.info("[{}] GET /api/v1/pitches - pitchType: {}, status: {}", instanceId, pitchType, status);
        List<PitchResponse> pitches = pitchService.getAllPitches(pitchType, status);
        return ResponseEntity.ok(pitches);
    }

    private Long extractUserId(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Long id) {
            return id;
        }
        return null;
    }

    private boolean isAdmin(Authentication auth) {
        if (auth == null || auth.getAuthorities() == null) {
            return false;
        }
        return auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_admin".equalsIgnoreCase(a.getAuthority()) || "admin".equalsIgnoreCase(a.getAuthority()));
    }

    @Operation(summary = "Lấy danh sách sân bóng của chính chủ sân đang đăng nhập",
               description = "Chỉ trả về các sân có ownerId trùng với tài khoản đang đăng nhập (chusan/admin).",
               security = @SecurityRequirement(name = "BearerAuth"))
    @GetMapping("/my-pitches")
    public ResponseEntity<List<PitchResponse>> getMyPitches(Authentication authentication) {
        Long ownerId = extractUserId(authentication);
        log.info("[{}] GET /api/v1/pitches/my-pitches - ownerId={}", instanceId, ownerId);
        return ResponseEntity.ok(pitchService.getPitchesByOwner(ownerId));
    }

    @Operation(summary = "Lấy thông tin chi tiết một sân bóng theo ID",
               description = "Tra cứu thông tin chi tiết của sân bóng bao gồm cấu hình, đơn giá thuê mỗi giờ và trạng thái hoạt động. API này được Booking Service gọi sang qua FeignClient.")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "Tìm thấy thông tin sân bóng",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = PitchResponse.class))),
            @ApiResponse(responseCode = "404", description = "Không tìm thấy sân bóng với ID tương ứng",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping("/{id}")
    public ResponseEntity<PitchResponse> getPitchById(
            @Parameter(description = "Mã ID của sân bóng", example = "1")
            @PathVariable Long id) {

        log.info("[{}] GET /api/v1/pitches/{} - Tra cứu chi tiết sân bóng", instanceId, id);
        PitchResponse pitch = pitchService.getPitchById(id);
        return ResponseEntity.ok(pitch);
    }

    @Operation(summary = "Thêm mới sân bóng vào hệ thống",
               description = "Chỉ dành riêng cho vai trò Chủ sân (chusan) hoặc Quản trị viên (admin). Yêu cầu gửi kèm Bearer Token hợp lệ.",
               security = @SecurityRequirement(name = "BearerAuth"))
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "Tạo sân bóng mới thành công",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = PitchResponse.class))),
            @ApiResponse(responseCode = "400", description = "Dữ liệu đầu vào không hợp lệ (tên trống, giá âm, v.v.)",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "401", description = "Chưa đăng nhập / Thiếu JWT token",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "403", description = "Không đủ quyền truy cập (tài khoản role user)",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @PostMapping
    public ResponseEntity<PitchResponse> createPitch(
            @Valid @RequestBody CreatePitchRequest request,
            Authentication authentication) {

        Long ownerId = extractUserId(authentication);
        log.info("[{}] POST /api/v1/pitches - Thêm sân bóng mới: {} (ownerId={})", instanceId, request.getName(), ownerId);
        PitchResponse created = pitchService.createPitch(request, ownerId);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.getId())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "Cập nhật thông tin sân bóng",
               description = "Cho phép Chủ sân (chusan) chỉnh sửa sân do mình đăng tải, hoặc Quản trị viên (admin) chỉnh sửa mọi sân.",
               security = @SecurityRequirement(name = "BearerAuth"))
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "Cập nhật thông tin sân thành công",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = PitchResponse.class))),
            @ApiResponse(responseCode = "400", description = "Dữ liệu đầu vào không hợp lệ",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "401", description = "Chưa đăng nhập / Thiếu JWT token",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "403", description = "Không đủ quyền truy cập hoặc không phải chủ sở hữu sân",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "404", description = "Không tìm thấy sân bóng cần cập nhật",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @PutMapping("/{id}")
    public ResponseEntity<PitchResponse> updatePitch(
            @Parameter(description = "Mã ID của sân bóng cần chỉnh sửa", example = "1")
            @PathVariable Long id,
            @Valid @RequestBody UpdatePitchRequest request,
            Authentication authentication) {

        Long actorUserId = extractUserId(authentication);
        boolean admin = isAdmin(authentication);
        log.info("[{}] PUT /api/v1/pitches/{} - Cập nhật thông tin sân: {} (userId={}, admin={})",
                instanceId, id, request.getName(), actorUserId, admin);
        PitchResponse updated = pitchService.updatePitch(id, request, actorUserId, admin);
        return ResponseEntity.ok(updated);
    }

    @Operation(summary = "Xóa sân bóng",
               description = "Chủ sân (chusan) chỉ được xóa sân do mình đăng tải; Quản trị viên (admin) xóa được mọi sân.",
               security = @SecurityRequirement(name = "BearerAuth"))
    @ApiResponses(value = {
            @ApiResponse(responseCode = "204", description = "Xóa sân bóng thành công"),
            @ApiResponse(responseCode = "401", description = "Chưa đăng nhập / Thiếu JWT token",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "403", description = "Không đủ quyền truy cập hoặc không phải chủ sở hữu sân",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "404", description = "Không tìm thấy sân bóng cần xóa",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePitch(
            @Parameter(description = "Mã ID của sân bóng cần xóa", example = "1")
            @PathVariable Long id,
            Authentication authentication) {

        Long actorUserId = extractUserId(authentication);
        boolean admin = isAdmin(authentication);
        log.info("[{}] DELETE /api/v1/pitches/{} (userId={}, admin={})", instanceId, id, actorUserId, admin);
        pitchService.deletePitch(id, actorUserId, admin);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cập nhật trạng thái sân bóng (hoạt động / bảo trì)",
               description = "Chủ sân (chusan) chỉ đổi trạng thái sân do mình đăng tải; Admin (admin) đổi được mọi sân.",
               security = @SecurityRequirement(name = "BearerAuth"))
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "Cập nhật trạng thái thành công",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = PitchResponse.class))),
            @ApiResponse(responseCode = "400", description = "Trạng thái gửi lên không đúng định dạng",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "401", description = "Chưa đăng nhập / Thiếu JWT token",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "403", description = "Không đủ quyền truy cập hoặc không phải chủ sở hữu sân",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "404", description = "Không tìm thấy sân bóng cần cập nhật",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @PatchMapping("/{id}/status")
    public ResponseEntity<PitchResponse> updatePitchStatus(
            @Parameter(description = "Mã ID của sân bóng cần đổi trạng thái", example = "1")
            @PathVariable Long id,
            @Valid @RequestBody UpdatePitchStatusRequest request,
            Authentication authentication) {

        Long actorUserId = extractUserId(authentication);
        boolean admin = isAdmin(authentication);
        log.info("[{}] PATCH /api/v1/pitches/{}/status - Cập nhật trạng thái sang {} (userId={}, admin={})",
                instanceId, id, request.getStatus(), actorUserId, admin);
        PitchResponse updated = pitchService.updatePitchStatus(id, request, actorUserId, admin);
        return ResponseEntity.ok(updated);
    }
}
