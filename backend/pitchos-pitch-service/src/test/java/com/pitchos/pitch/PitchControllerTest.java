package com.pitchos.pitch;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pitchos.pitch.dto.CreatePitchRequest;
import com.pitchos.pitch.dto.UpdatePitchRequest;
import com.pitchos.pitch.dto.UpdatePitchStatusRequest;
import com.pitchos.pitch.entity.PitchStatus;
import com.pitchos.pitch.entity.PitchType;
import com.pitchos.pitch.security.JwtUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:pitchos_pitch_db;DB_CLOSE_DELAY=-1;MODE=MySQL;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
})
@AutoConfigureMockMvc
@ActiveProfiles("h2")
@Transactional
public class PitchControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtUtil jwtUtil;

    // Token mẫu ký bằng secret key chuẩn
    private String getAdminToken() {
        return jwtUtil.generateTestToken("admin", 1L, "admin", 3600000L);
    }

    private String getChusanToken() {
        return jwtUtil.generateTestToken("chusan", 2L, "chusan", 3600000L);
    }

    private String getUserToken() {
        return jwtUtil.generateTestToken("user", 3L, "user", 3600000L);
    }

    @Test
    @DisplayName("Ca 1: GET /api/v1/pitches công khai không cần token -> 200 OK và có danh sách sân")
    void testGetAllPitches_Public_Success() throws Exception {
        mockMvc.perform(get("/api/v1/pitches"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))))
                .andExpect(jsonPath("$[0].name", notNullValue()))
                .andExpect(jsonPath("$[0].pricePerHour", notNullValue()));
    }

    @Test
    @DisplayName("Ca 2: GET /api/v1/pitches/1 lấy chi tiết sân -> 200 OK")
    void testGetPitchById_Success() throws Exception {
        mockMvc.perform(get("/api/v1/pitches/1"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Sân bóng Mini Tiểu Ngư")))
                .andExpect(jsonPath("$.status", is("hoat_dong")));
    }

    @Test
    @DisplayName("Ca 3: GET /api/v1/pitches/99999 sân không tồn tại -> 404 Not Found")
    void testGetPitchById_NotFound() throws Exception {
        mockMvc.perform(get("/api/v1/pitches/99999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)))
                .andExpect(jsonPath("$.error", is("Not Found")))
                .andExpect(jsonPath("$.message", containsString("Không tìm thấy sân bóng")));
    }

    @Test
    @DisplayName("Ca 4 (Bảo mật 401): POST /api/v1/pitches không gửi token -> 401 Unauthorized")
    void testCreatePitch_NoToken_Unauthorized() throws Exception {
        CreatePitchRequest req = new CreatePitchRequest(
                "Sân Test", PitchType.san_5, new BigDecimal("300000.00"),
                "Hà Nội", null, null
        );

        mockMvc.perform(post("/api/v1/pitches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status", is(401)))
                .andExpect(jsonPath("$.error", is("Unauthorized")))
                .andExpect(jsonPath("$.message", containsString("Chưa xác thực danh tính")));
    }

    @Test
    @DisplayName("Ca 5 (Bảo mật 403): POST /api/v1/pitches dùng token role user -> 403 Forbidden")
    void testCreatePitch_UserRole_Forbidden() throws Exception {
        CreatePitchRequest req = new CreatePitchRequest(
                "Sân Test", PitchType.san_5, new BigDecimal("300000.00"),
                "Hà Nội", null, null
        );

        mockMvc.perform(post("/api/v1/pitches")
                        .header("Authorization", "Bearer " + getUserToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)))
                .andExpect(jsonPath("$.error", is("Forbidden")))
                .andExpect(jsonPath("$.message", containsString("không đủ quyền")));
    }

    @Test
    @DisplayName("Ca 6 (Validation 400): POST /api/v1/pitches token chusan nhưng dữ liệu sai (tên trống, giá âm) -> 400 Bad Request")
    void testCreatePitch_Validation_BadRequest() throws Exception {
        CreatePitchRequest invalidReq = new CreatePitchRequest(
                "", // Tên trống vi phạm @NotBlank
                PitchType.san_5,
                new BigDecimal("-500000.00"), // Giá âm vi phạm @Positive
                "", // Địa chỉ trống vi phạm @NotBlank
                null, null
        );

        mockMvc.perform(post("/api/v1/pitches")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.error", is("Bad Request")))
                .andExpect(jsonPath("$.errors.name", containsString("Tên sân bóng không được để trống")))
                .andExpect(jsonPath("$.errors.pricePerHour", containsString("phải lớn hơn 0")))
                .andExpect(jsonPath("$.errors.address", containsString("Địa chỉ sân không được để trống")));
    }

    @Test
    @DisplayName("Ca 7 (Thành công 201): POST /api/v1/pitches token chusan và dữ liệu chuẩn -> 201 Created")
    void testCreatePitch_ChusanRole_Created() throws Exception {
        CreatePitchRequest validReq = new CreatePitchRequest(
                "Sân bóng Hàng Đẫy VIP",
                PitchType.san_7,
                new BigDecimal("600000.00"),
                "Số 9 Trịnh Hoài Đức, Đống Đa, Hà Nội",
                "https://images.unsplash.com/photo-1529900240041-22f1df4d0a11",
                "https://maps.google.com/?q=21.0285,105.8342"
        );

        mockMvc.perform(post("/api/v1/pitches")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.name", is("Sân bóng Hàng Đẫy VIP")))
                .andExpect(jsonPath("$.pitchType", is("san_7")))
                .andExpect(jsonPath("$.status", is("hoat_dong")));
    }

    @Test
    @DisplayName("Ca 8: PATCH /api/v1/pitches/1/status token chusan -> 200 OK cập nhật trạng thái")
    void testUpdatePitchStatus_Success() throws Exception {
        UpdatePitchStatusRequest req = new UpdatePitchStatusRequest(PitchStatus.bao_tri);

        mockMvc.perform(patch("/api/v1/pitches/1/status")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.status", is("bao_tri")));
    }

    @Test
    @DisplayName("Ca 9 (KT2 - Instance Info): GET /api/v1/instance-info công khai không cần token -> 200 OK và trả về serviceName, instanceId, port")
    void testGetInstanceInfo_Public_Success() throws Exception {
        mockMvc.perform(get("/api/v1/instance-info"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.serviceName", is("pitchos-pitch-service")))
                .andExpect(jsonPath("$.instanceId", notNullValue()))
                .andExpect(jsonPath("$.port", notNullValue()));
    }

    @Test
    @DisplayName("Ca 10 (KT2 - Actuator Health): GET /actuator/health công khai không cần token -> 200 OK")
    void testActuatorHealth_Public_Success() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")));
    }

    @Test
    @DisplayName("TC-NEG-PITCH-01: POST /api/v1/pitches thiếu name và pricePerHour = 0 -> 400 Bad Request")
    void testCreatePitch_ZeroPriceAndNullName_BadRequest() throws Exception {
        CreatePitchRequest invalidReq = new CreatePitchRequest(
                null,
                PitchType.san_5,
                BigDecimal.ZERO,
                "Số 12 Chùa Bộc, Hà Nội",
                null, null
        );

        mockMvc.perform(post("/api/v1/pitches")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.errors.name", notNullValue()))
                .andExpect(jsonPath("$.errors.pricePerHour", notNullValue()));
    }

    @Test
    @DisplayName("TC-NEG-PITCH-02: PATCH /api/v1/pitches/1/status dùng token role user -> 403 Forbidden")
    void testUpdatePitchStatus_UserRole_Forbidden() throws Exception {
        UpdatePitchStatusRequest req = new UpdatePitchStatusRequest(PitchStatus.bao_tri);

        mockMvc.perform(patch("/api/v1/pitches/1/status")
                        .header("Authorization", "Bearer " + getUserToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)))
                .andExpect(jsonPath("$.error", is("Forbidden")));
    }

    @Test
    @DisplayName("TC-BIZ-PITCH-01: Cập nhật trạng thái bao_tri rồi GET lại sân -> trả đúng status = bao_tri")
    void testUpdatePitchStatus_ThenGetPitch_ReflectsBaoTri() throws Exception {
        UpdatePitchStatusRequest req = new UpdatePitchStatusRequest(PitchStatus.bao_tri);

        mockMvc.perform(patch("/api/v1/pitches/1/status")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("bao_tri")));

        mockMvc.perform(get("/api/v1/pitches/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.status", is("bao_tri")));
    }

    @Test
    @DisplayName("TC-OBS-PITCH-01: Truyền X-Correlation-ID -> response trả lại đúng cid; thiếu header -> tự sinh UUID")
    void testCorrelationIdHeader_EchoedAndGenerated() throws Exception {
        mockMvc.perform(get("/api/v1/pitches/1")
                        .header("X-Correlation-ID", "test-cid-123"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID", "test-cid-123"));

        mockMvc.perform(get("/api/v1/pitches/1"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID", not(emptyOrNullString())));
    }

    @Test
    @DisplayName("TC-OBS-PITCH-02: Actuator tách liveness/readiness, mở metrics và khóa /actuator/env")
    void testActuatorProbesAndSecurity() throws Exception {
        mockMvc.perform(get("/actuator/health/liveness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")));

        mockMvc.perform(get("/actuator/health/readiness"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")));

        mockMvc.perform(get("/actuator/metrics/http.server.requests"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name", is("http.server.requests")));

        mockMvc.perform(get("/actuator/env"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/actuator/env")
                        .header("Authorization", "Bearer " + getChusanToken()))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("TC-INT-PITCH-DELAY-OFF: Mặc định test.delay.enabled=false -> GET /api/v1/pitches/1 phản hồi nhanh")
    void testGetPitchById_DefaultNoDelay_FastResponse() throws Exception {
        long start = System.currentTimeMillis();
        mockMvc.perform(get("/api/v1/pitches/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)));
        long elapsedMs = System.currentTimeMillis() - start;

        assertTrue(elapsedMs < 1000, "Phản hồi mặc định phải nhanh (< 1000ms), thực tế: " + elapsedMs + "ms");
    }

    @Test
    @DisplayName("Ca 11: PUT /api/v1/pitches/1 token chusan -> 200 OK cập nhật tên, loại sân, giá, địa chỉ, trạng thái")
    void testUpdatePitch_ChusanRole_Success() throws Exception {
        UpdatePitchRequest req = new UpdatePitchRequest(
                "Sân bóng Tiểu Ngư VIP 2026",
                PitchType.san_7,
                new BigDecimal("450000.00"),
                "Số 99 Chùa Bộc, Đống Đa, Hà Nội",
                "https://cdn.jsdelivr.net/gh/viduchung/QL-SanBong-PTPM@main/images/1_san_bong_ha_tri.webp",
                "https://maps.google.com/?q=21.0076,105.8286",
                PitchStatus.bao_tri
        );

        mockMvc.perform(put("/api/v1/pitches/1")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Sân bóng Tiểu Ngư VIP 2026")))
                .andExpect(jsonPath("$.pitchType", is("san_7")))
                .andExpect(jsonPath("$.pricePerHour", is(450000.0)))
                .andExpect(jsonPath("$.address", is("Số 99 Chùa Bộc, Đống Đa, Hà Nội")))
                .andExpect(jsonPath("$.status", is("bao_tri")));
    }

    @Test
    @DisplayName("Ca 12: PUT /api/v1/pitches/1 token role user -> 403 Forbidden")
    void testUpdatePitch_UserRole_Forbidden() throws Exception {
        UpdatePitchRequest req = new UpdatePitchRequest(
                "Hack tên sân", PitchType.san_5, new BigDecimal("100000.00"),
                "Hà Nội", null, null, null
        );

        mockMvc.perform(put("/api/v1/pitches/1")
                        .header("Authorization", "Bearer " + getUserToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)));
    }

    @Test
    @DisplayName("Ca 13: PUT /api/v1/pitches/99999 không tồn tại -> 404 Not Found")
    void testUpdatePitch_NotFound() throws Exception {
        UpdatePitchRequest req = new UpdatePitchRequest(
                "Sân không tồn tại", PitchType.san_5, new BigDecimal("300000.00"),
                "Hà Nội", null, null, null
        );

        mockMvc.perform(put("/api/v1/pitches/99999")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)));
    }

    @Test
    @DisplayName("Ca 14 (Ownership): GET /api/v1/pitches/my-pitches chỉ trả về các sân thuộc owner hiện tại")
    void testGetMyPitches_ReturnsOnlyOwnedPitches() throws Exception {
        mockMvc.perform(get("/api/v1/pitches/my-pitches")
                        .header("Authorization", "Bearer " + getChusanToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[*].ownerId", everyItem(is(2))));
    }

    @Test
    @DisplayName("Ca 15 (Ownership 403): Chủ sân KHÔNG được sửa, đổi trạng thái hoặc xóa sân của chủ sân khác")
    void testChusanCannotModifyOrDeleteOtherOwnerPitch() throws Exception {
        // Sân ID 4 thuộc ownerId = 4L, còn chusan token có userId = 2L
        UpdatePitchRequest req = new UpdatePitchRequest(
                "Cố tình sửa sân người khác", PitchType.san_7, new BigDecimal("500000.00"),
                "Hà Nội", null, null, null
        );

        mockMvc.perform(put("/api/v1/pitches/4")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)));

        mockMvc.perform(patch("/api/v1/pitches/4/status")
                        .header("Authorization", "Bearer " + getChusanToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdatePitchStatusRequest(PitchStatus.bao_tri))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)));

        mockMvc.perform(delete("/api/v1/pitches/4")
                        .header("Authorization", "Bearer " + getChusanToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)));
    }

    @Test
    @DisplayName("Ca 16 (Delete): Chủ sân xóa được sân của chính mình -> 204 No Content")
    void testChusanDeleteOwnPitch_Success() throws Exception {
        mockMvc.perform(delete("/api/v1/pitches/2")
                        .header("Authorization", "Bearer " + getChusanToken()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/pitches/2"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Ca 17 (Admin): Admin sửa và xóa được sân của bất kỳ chủ sân nào")
    void testAdminCanEditAndDeleteAnyPitch() throws Exception {
        // Sân ID 4 thuộc ownerId = 4L, Admin có userId = 1L nhưng role = admin
        UpdatePitchRequest req = new UpdatePitchRequest(
                "Sân đã được Admin chỉnh sửa", PitchType.san_10, new BigDecimal("900000.00"),
                "Mỹ Đình, Hà Nội", null, null, PitchStatus.hoat_dong
        );

        mockMvc.perform(put("/api/v1/pitches/4")
                        .header("Authorization", "Bearer " + getAdminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name", is("Sân đã được Admin chỉnh sửa")))
                .andExpect(jsonPath("$.pricePerHour", is(900000.0)));

        mockMvc.perform(delete("/api/v1/pitches/4")
                        .header("Authorization", "Bearer " + getAdminToken()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/pitches/4"))
                .andExpect(status().isNotFound());
    }
}
