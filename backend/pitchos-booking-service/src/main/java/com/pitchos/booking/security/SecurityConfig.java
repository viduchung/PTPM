package com.pitchos.booking.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Phân quyền Booking Service:
 *   POST  /api/v1/bookings              → user
 *   GET   /api/v1/bookings/my-bookings  → user
 *   PATCH /api/v1/bookings/{id}/status  → chusan, admin
 *   GET   /api/v1/bookings/pitch-instance → công khai (kiểm thử cân bằng tải)
 *   GET   /actuator/health, /actuator/health/**, /actuator/info, /actuator/metrics/** → công khai (giám sát)
 * Không có / sai token → 401 Unauthorized; sai vai trò → 403 Forbidden.
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtUtil jwtUtil;

    /** Danh sách origin của Frontend được phép gọi API (đọc từ property, mặc định các cổng dev phổ biến). */
    @Value("${pitchos.cors.allowed-origins:http://localhost:5173,http://localhost:3000,http://localhost:4200,http://127.0.0.1:5173}")
    private List<String> allowedOrigins;

    /**
     * Cho phép Frontend (SPA chạy trên trình duyệt) gọi trực tiếp API của dịch vụ này.
     * Phơi lại X-Correlation-ID và X-Idempotency-Replayed để FE đọc được mã truy vết và cờ gửi lặp.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("X-Correlation-ID", "X-Idempotency-Replayed", "Retry-After"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/error").permitAll()
                        // KT2: healthcheck Docker, giám sát vận hành và kiểm thử cân bằng tải
                        // phải gọi được khi không có token
                        // TH9-10: thêm liveness/readiness (/actuator/health/**) và metrics.
                        // Các endpoint Actuator khác không được expose nên không tồn tại.
                        .requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info",
                                "/actuator/metrics", "/actuator/metrics/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings/pitch-instance").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings").hasRole("user")
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings/my-bookings").hasRole("user")
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings").hasAnyRole("chusan", "admin")
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/bookings/*/status").hasAnyRole("chusan", "admin")
                        .requestMatchers("/api/v1/telegram/admin/**").hasRole("admin")
                        .requestMatchers("/api/v1/telegram/owner/**").hasAnyRole("chusan", "admin")
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .addFilterBefore(new JwtAuthenticationFilter(jwtUtil), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
