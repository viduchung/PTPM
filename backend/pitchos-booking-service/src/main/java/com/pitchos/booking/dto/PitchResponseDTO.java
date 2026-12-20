package com.pitchos.booking.dto;

import lombok.*;

import java.math.BigDecimal;

/**
 * Thông tin sân nhận về từ Pitch Service (GET /api/v1/pitches/{id}).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PitchResponseDTO {

    private Long id;
    private String name;
    private BigDecimal pricePerHour;
    private String status;   // hoat_dong | bao_tri
    private Long ownerId;

    /** Giữ tương thích ngược với các test cũ chỉ truyền 4 tham số. */
    public PitchResponseDTO(Long id, String name, BigDecimal pricePerHour, String status) {
        this(id, name, pricePerHour, status, null);
    }
}
