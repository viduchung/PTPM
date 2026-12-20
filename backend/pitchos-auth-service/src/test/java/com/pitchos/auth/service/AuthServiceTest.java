package com.pitchos.auth.service;

import com.pitchos.auth.dto.LoginRequest;
import com.pitchos.auth.dto.LoginResponse;
import com.pitchos.auth.dto.RegisterRequest;
import com.pitchos.auth.dto.UpdateUserRequest;
import com.pitchos.auth.dto.UserResponse;
import com.pitchos.auth.entity.Role;
import com.pitchos.auth.entity.User;
import com.pitchos.auth.exception.BadRequestException;
import com.pitchos.auth.exception.UnauthorizedException;
import com.pitchos.auth.repository.UserRepository;
import com.pitchos.auth.security.JwtTokenProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit & Business Testing cho AuthService (TH9–10 — NV2, Hoàng).
 * Dùng JUnit 5 + Mockito: cô lập tầng nghiệp vụ, không cần MySQL hay Spring context.
 *
 * Phủ 4 Test Case bắt buộc trong bảng nhiệm vụ của Hoàng:
 *   TC-BIZ-AUTH-01, TC-NEG-AUTH-01, TC-BIZ-AUTH-02, TC-NEG-AUTH-02.
 */
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @InjectMocks
    private AuthService authService;

    private RegisterRequest validRegisterRequest() {
        return new RegisterRequest(
                "khachhang01",
                "khachhang01@gmail.com",
                "123456",
                "Nguyễn Văn Khách Hàng",
                "0912345678");
    }

    @Test
    @DisplayName("TC-BIZ-AUTH-01: Đăng ký thành công — mật khẩu được băm BCrypt, role mặc định 'user'")
    void register_success_passwordEncoded_roleUser() {
        RegisterRequest request = validRegisterRequest();

        when(userRepository.existsByUsername("khachhang01")).thenReturn(false);
        when(userRepository.existsByEmail("khachhang01@gmail.com")).thenReturn(false);
        when(passwordEncoder.encode("123456")).thenReturn("$2a$10$hashedBcryptValue");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        UserResponse response = authService.register(request);

        // Mật khẩu KHÔNG được lưu dạng plain-text: phải đi qua passwordEncoder.encode().
        verify(passwordEncoder).encode("123456");

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User persisted = captor.getValue();
        assertThat(persisted.getPassword()).isEqualTo("$2a$10$hashedBcryptValue");
        assertThat(persisted.getPassword()).isNotEqualTo("123456");
        // Client không được tự chọn role — luôn cố định 'user' để tránh leo thang đặc quyền.
        assertThat(persisted.getRole()).isEqualTo(Role.user);

        assertThat(response.getId()).isEqualTo(10L);
        assertThat(response.getUsername()).isEqualTo("khachhang01");
    }

    @Test
    @DisplayName("TC-NEG-AUTH-01: Đăng ký trùng username → ném BadRequestException (400)")
    void register_duplicateUsername_throwsBadRequest() {
        RegisterRequest request = validRegisterRequest();
        when(userRepository.existsByUsername("khachhang01")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("đã tồn tại");

        // Không được tạo bản ghi nào khi dữ liệu vi phạm ràng buộc duy nhất.
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("TC-BIZ-AUTH-02: Đăng nhập đúng → sinh JWT hợp lệ chứa đúng userId & role")
    void login_success_generatesJwtWithUserIdAndRole() {
        LoginRequest request = new LoginRequest("chusan", "123456");
        User user = User.builder()
                .id(2L)
                .username("chusan")
                .email("chusan@gmail.com")
                .password("$2a$10$hashedBcryptValue")
                .fullName("Trần Văn Chủ Sân")
                .role(Role.chusan)
                .build();

        when(userRepository.findByUsername("chusan")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("123456", "$2a$10$hashedBcryptValue")).thenReturn(true);
        when(jwtTokenProvider.generateToken(user)).thenReturn("fake.jwt.token");
        when(jwtTokenProvider.getExpiresInSeconds()).thenReturn(86400L);

        LoginResponse response = authService.login(request);

        verify(jwtTokenProvider).generateToken(user);
        assertThat(response.getAccessToken()).isEqualTo("fake.jwt.token");
        assertThat(response.getTokenType()).isEqualTo("Bearer");
        // Token của người vừa đăng nhập phải mang đúng userId & role của chính họ.
        assertThat(response.getUserId()).isEqualTo(2L);
        assertThat(response.getRole()).isEqualTo(Role.chusan);
        assertThat(response.getUsername()).isEqualTo("chusan");
    }

    @Test
    @DisplayName("TC-NEG-AUTH-02: Sai mật khẩu / tài khoản không tồn tại → ném UnauthorizedException (401)")
    void login_wrongPasswordOrMissingUser_throwsUnauthorized() {
        // Trường hợp 1: tài khoản không tồn tại.
        when(userRepository.findByUsername("khong_ton_tai")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> authService.login(new LoginRequest("khong_ton_tai", "123456")))
                .isInstanceOf(UnauthorizedException.class);

        // Trường hợp 2: đúng tài khoản nhưng sai mật khẩu.
        User user = User.builder()
                .id(2L).username("chusan").password("$2a$10$hashedBcryptValue")
                .fullName("Trần Văn Chủ Sân").role(Role.chusan).build();
        when(userRepository.findByUsername("chusan")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(anyString(), anyString())).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("chusan", "sai_mat_khau")))
                .isInstanceOf(UnauthorizedException.class);

        // Không cấp token trong mọi trường hợp đăng nhập thất bại.
        verify(jwtTokenProvider, never()).generateToken(any(User.class));
    }

    @Test
    @DisplayName("TC-ADMIN-USER-01: Tài khoản bị khóa (active=false) đăng nhập → ném UnauthorizedException")
    void login_bannedUser_throwsUnauthorized() {
        User banned = User.builder()
                .id(3L).username("user").password("$2a$10$hashedBcryptValue")
                .fullName("Khách Bị Khóa").role(Role.user).active(false).build();
        when(userRepository.findByUsername("user")).thenReturn(Optional.of(banned));
        when(passwordEncoder.matches("123456", "$2a$10$hashedBcryptValue")).thenReturn(true);

        assertThatThrownBy(() -> authService.login(new LoginRequest("user", "123456")))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("khóa");
        verify(jwtTokenProvider, never()).generateToken(any(User.class));
    }

    @Test
    @DisplayName("TC-ADMIN-USER-02: Admin chỉnh sửa thông tin, vai trò & khóa/mở khóa user thành công; không tự khóa mình")
    void admin_updateAndBanUser_rules() {
        User target = User.builder()
                .id(3L).username("user").email("user@gmail.com").password("$2a$10$old")
                .fullName("Khách Cũ").phone("0912345678").role(Role.user).active(true).build();
        when(userRepository.findById(3L)).thenReturn(Optional.of(target));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateUserRequest req = new UpdateUserRequest("Khách Mới", "user@gmail.com", "0999888777", Role.chusan, false, null);
        UserResponse updated = authService.updateUser(3L, req, "admin");
        assertThat(updated.getFullName()).isEqualTo("Khách Mới");
        assertThat(updated.getRole()).isEqualTo(Role.chusan);
        assertThat(updated.getActive()).isFalse();

        // Admin không thể tự khóa chính mình
        User adminUser = User.builder()
                .id(1L).username("admin").email("admin@gmail.com").role(Role.admin).active(true).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(adminUser));
        assertThatThrownBy(() -> authService.updateUserStatus(1L, false, "admin"))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> authService.deleteUser(1L, "admin"))
                .isInstanceOf(BadRequestException.class);
    }
}
