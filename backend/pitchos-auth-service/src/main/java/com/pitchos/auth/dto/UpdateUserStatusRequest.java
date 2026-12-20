package com.pitchos.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Schema(description = "Yêu cầu khóa (ban) hoặc mở khóa tài khoản người dùng")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserStatusRequest {

    @NotNull(message = "Trạng thái active không được để trống")
    @Schema(description = "true = mở khóa hoạt động, false = khóa (ban) tài khoản", example = "false")
    private Boolean active;
}
