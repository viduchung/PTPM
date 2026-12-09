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

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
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
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/bookings/*/status").hasAnyRole("chusan", "admin")
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .addFilterBefore(new JwtAuthenticationFilter(jwtUtil), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
