package com.pitchos.auth.dto;

import com.pitchos.auth.entity.Role;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Schema(description = "Thông tin cập nhật tài khoản người dùng (chỉ Admin)")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserRequest {

    @NotBlank(message = "Họ và tên không được để trống")
    @Size(max = 100, message = "Họ và tên tối đa 100 ký tự")
    @Schema(description = "Họ và tên", example = "Nguyễn Văn An")
    private String fullName;

    @NotBlank(message = "Email không được để trống")
    @Email(message = "Địa chỉ email không đúng định dạng")
    @Size(max = 100, message = "Email tối đa 100 ký tự")
    @Schema(description = "Email", example = "an@gmail.com")
    private String email;

    @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
    @Schema(description = "Số điện thoại", example = "0912345678")
    private String phone;

    @NotNull(message = "Vai trò không được để trống (admin, chusan, user)")
    @Schema(description = "Vai trò", example = "chusan")
    private Role role;

    @Schema(description = "Trạng thái tài khoản (true = hoạt động, false = bị khóa)", example = "true")
    private Boolean active;

    @Schema(description = "Mật khẩu mới (bỏ trống nếu không muốn đổi mật khẩu)", example = "")
    private String newPassword;
}
