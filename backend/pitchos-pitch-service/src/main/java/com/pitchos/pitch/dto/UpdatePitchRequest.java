package com.pitchos.pitch.dto;

import com.pitchos.pitch.entity.PitchStatus;
import com.pitchos.pitch.entity.PitchType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

@Schema(description = "Thông tin yêu cầu cập nhật sân bóng")
public class UpdatePitchRequest {

    @NotBlank(message = "Tên sân bóng không được để trống")
    @Size(max = 150, message = "Tên sân không được vượt quá 150 ký tự")
    @Schema(description = "Tên sân bóng", example = "Sân bóng Hà Trì VIP")
    private String name;

    @NotNull(message = "Loại sân không được để trống (san_5, san_7, san_10)")
    @Schema(description = "Loại sân bóng", example = "san_7")
    private PitchType pitchType;

    @NotNull(message = "Đơn giá thuê mỗi giờ không được để trống")
    @Positive(message = "Đơn giá thuê mỗi giờ phải lớn hơn 0")
    @Schema(description = "Đơn giá thuê mỗi giờ (VNĐ)", example = "400000.00")
    private BigDecimal pricePerHour;

    @NotBlank(message = "Địa chỉ sân không được để trống")
    @Size(max = 255, message = "Địa chỉ sân không được vượt quá 255 ký tự")
    @Schema(description = "Địa chỉ sân bóng", example = "Hà Trì, Hà Đông, Hà Nội")
    private String address;

    @Size(max = 500, message = "URL ảnh đại diện không được vượt quá 500 ký tự")
    @Schema(description = "URL ảnh đại diện sân", example = "https://cdn.jsdelivr.net/gh/viduchung/QL-SanBong-PTPM@main/images/1_san_bong_ha_tri.webp")
    private String thumbnailUrl;

    @Schema(description = "Link Google Maps chỉ đường", example = "https://maps.google.com/?q=20.9643,105.7821")
    private String googleMapUrl;

    @Schema(description = "Trạng thái sân (không bắt buộc; giữ nguyên nếu bỏ trống)", example = "hoat_dong")
    private PitchStatus status;

    @Size(max = 20, message = "Số điện thoại liên hệ không được vượt quá 20 ký tự")
    @Schema(description = "Số điện thoại liên hệ chủ sân", example = "0987654321")
    private String ownerPhone;

    public UpdatePitchRequest() {
    }

    public UpdatePitchRequest(String name, PitchType pitchType, BigDecimal pricePerHour,
                              String address, String thumbnailUrl, String googleMapUrl, PitchStatus status) {
        this.name = name;
        this.pitchType = pitchType;
        this.pricePerHour = pricePerHour;
        this.address = address;
        this.thumbnailUrl = thumbnailUrl;
        this.googleMapUrl = googleMapUrl;
        this.status = status;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public PitchType getPitchType() { return pitchType; }
    public void setPitchType(PitchType pitchType) { this.pitchType = pitchType; }

    public BigDecimal getPricePerHour() { return pricePerHour; }
    public void setPricePerHour(BigDecimal pricePerHour) { this.pricePerHour = pricePerHour; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }

    public String getGoogleMapUrl() { return googleMapUrl; }
    public void setGoogleMapUrl(String googleMapUrl) { this.googleMapUrl = googleMapUrl; }

    public PitchStatus getStatus() { return status; }
    public void setStatus(PitchStatus status) { this.status = status; }

    public String getOwnerPhone() { return ownerPhone; }
    public void setOwnerPhone(String ownerPhone) { this.ownerPhone = ownerPhone; }
}
