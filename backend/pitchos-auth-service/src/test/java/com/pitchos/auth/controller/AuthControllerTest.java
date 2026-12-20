package com.pitchos.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pitchos.auth.config.CorrelationIdFilter;
import com.pitchos.auth.dto.LoginRequest;
import com.pitchos.auth.dto.LoginResponse;
import com.pitchos.auth.dto.RegisterRequest;
import com.pitchos.auth.dto.UpdateUserRequest;
import com.pitchos.auth.dto.UpdateUserStatusRequest;
import com.pitchos.auth.dto.UserResponse;
import com.pitchos.auth.entity.Role;
import com.pitchos.auth.entity.User;
import com.pitchos.auth.exception.UnauthorizedException;
import com.pitchos.auth.security.JwtAuthenticationFilter;
import com.pitchos.auth.security.JwtTokenProvider;
import com.pitchos.auth.security.SecurityConfig;
import com.pitchos.auth.service.AuthService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * API & Negative Testing cho tầng Controller + chuỗi bảo mật (TH9–10 — NV2, Hoàng).
 *
 * Nạp chuỗi filter THẬT: SecurityConfig (401/403), JwtAuthenticationFilter và
 * CorrelationIdFilter (gắn header X-Correlation-ID), chỉ mock tầng AuthService.
 *
 * Phủ 5 Test Case bắt buộc trong bảng nhiệm vụ của Hoàng:
 *   TC-API-AUTH-01, TC-API-AUTH-02, TC-NEG-AUTH-03, TC-NEG-AUTH-04, TC-API-AUTH-03.
 */
@WebMvcTest(controllers = {AuthController.class, UserController.class})
@Import({SecurityConfig.class, JwtTokenProvider.class, JwtAuthenticationFilter.class, CorrelationIdFilter.class})
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private AuthService authService;

    /** Sinh JWT thật cho một tài khoản vai trò bất kỳ, phục vụ kiểm thử phân quyền. */
    private String bearerTokenFor(Role role) {
        User user = User.builder()
                .id(99L).username("user_" + role.name()).fullName("Người Dùng Test").role(role).build();
        return "Bearer " + jwtTokenProvider.generateToken(user);
    }

    @Test
    @DisplayName("TC-API-AUTH-01: POST /register hợp lệ → 201 Created + header X-Correlation-ID")
    void register_valid_returns201WithCorrelationId() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "khachhang01", "khachhang01@gmail.com", "123456", "Nguyễn Văn Khách Hàng", "0912345678");
        UserResponse created = UserResponse.builder()
                .id(10L).username("khachhang01").email("khachhang01@gmail.com")
                .fullName("Nguyễn Văn Khách Hàng").role(Role.user).build();
        when(authService.register(any(RegisterRequest.class))).thenReturn(created);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(header().exists(CorrelationIdFilter.CORRELATION_ID_HEADER))
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.username").value("khachhang01"));
    }

    @Test
    @DisplayName("TC-API-AUTH-02: POST /login hợp lệ → 200 OK + accessToken, userId, role")
    void login_valid_returnsToken() throws Exception {
        LoginRequest request = new LoginRequest("chusan", "123456");
        LoginResponse response = LoginResponse.builder()
                .accessToken("fake.jwt.token").tokenType("Bearer").expiresIn(86400L)
                .userId(2L).username("chusan").fullName("Trần Văn Chủ Sân").role(Role.chusan).build();
        when(authService.login(any(LoginRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("fake.jwt.token"))
                .andExpect(jsonPath("$.userId").value(2))
                .andExpect(jsonPath("$.role").value("chusan"));
    }

    @Test
    @DisplayName("TC-NEG-AUTH-03: POST /register thiếu trường / email sai định dạng → 400 Bad Request")
    void register_invalidInput_returns400() throws Exception {
        // username rỗng + email sai định dạng + thiếu fullName → @Valid thất bại.
        RegisterRequest request = new RegisterRequest("", "email-sai-dinh-dang", "123456", "", "0912345678");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("TC-NEG-AUTH-04: POST /login sai mật khẩu → 401 Unauthorized")
    void login_wrongPassword_returns401() throws Exception {
        LoginRequest request = new LoginRequest("chusan", "sai_mat_khau");
        when(authService.login(any(LoginRequest.class)))
                .thenThrow(new UnauthorizedException("Tên đăng nhập hoặc mật khẩu không đúng"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("TC-API-AUTH-03: GET /api/v1/users — token 'user' → 403; không token → 401")
    void adminEndpoint_rbac() throws Exception {
        when(authService.getAllUsers()).thenReturn(java.util.List.of());

        // Có token nhưng vai trò 'user' thường → 403 Forbidden.
        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", bearerTokenFor(Role.user)))
                .andExpect(status().isForbidden());

        // Không gửi token → 401 Unauthorized.
        mockMvc.perform(get("/api/v1/users"))
                .andExpect(status().isUnauthorized());

        // Token vai trò 'admin' → 200 OK (đối chứng phân quyền đúng chiều).
        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", bearerTokenFor(Role.admin)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("TC-ADMIN-USER-03: PUT/PATCH/DELETE /api/v1/users/{id} — chỉ admin được phép, chusan/user nhận 403")
    void adminUserManagement_rbac() throws Exception {
        UserResponse updated = UserResponse.builder()
                .id(3L).username("user").email("user@gmail.com").fullName("Đã Sửa")
                .role(Role.chusan).active(false).build();
        when(authService.updateUser(anyLong(), any(UpdateUserRequest.class), anyString())).thenReturn(updated);
        when(authService.updateUserStatus(anyLong(), anyBoolean(), anyString())).thenReturn(updated);
        doNothing().when(authService).deleteUser(anyLong(), anyString());

        UpdateUserRequest updateReq = new UpdateUserRequest("Đã Sửa", "user@gmail.com", "0912345678", Role.chusan, false, null);
        UpdateUserStatusRequest banReq = new UpdateUserStatusRequest(false);

        // Role chusan không được sửa/ban/xóa user -> 403
        mockMvc.perform(put("/api/v1/users/3")
                        .header("Authorization", bearerTokenFor(Role.chusan))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/users/3/status")
                        .header("Authorization", bearerTokenFor(Role.chusan))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(banReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/users/3")
                        .header("Authorization", bearerTokenFor(Role.chusan)))
                .andExpect(status().isForbidden());

        // Role admin được phép sửa (200), ban (200), xóa (204)
        mockMvc.perform(put("/api/v1/users/3")
                        .header("Authorization", bearerTokenFor(Role.admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Đã Sửa"));

        mockMvc.perform(patch("/api/v1/users/3/status")
                        .header("Authorization", bearerTokenFor(Role.admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(banReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(delete("/api/v1/users/3")
                        .header("Authorization", bearerTokenFor(Role.admin)))
                .andExpect(status().isNoContent());
    }
}
