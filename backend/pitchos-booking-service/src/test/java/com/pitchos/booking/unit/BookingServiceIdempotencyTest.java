package com.pitchos.booking.unit;

import com.pitchos.booking.client.PitchGateway;
import com.pitchos.booking.dto.BookingRequest;
import com.pitchos.booking.dto.BookingResult;
import com.pitchos.booking.dto.PitchResponseDTO;
import com.pitchos.booking.entity.Booking;
import com.pitchos.booking.entity.BookingStatus;
import com.pitchos.booking.exception.ConflictException;
import com.pitchos.booking.repository.BookingRepository;
import com.pitchos.booking.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/**
 * TH9-10 (Kich ban 5) - Nhanh chong trung khi CHAY NHIEU INSTANCE Booking: khoa trong bo nho khong
 * chan duoc, UNIQUE uq_booking_idempotency_key cua MySQL nem DataIntegrityViolationException.
 * BookingService phai doc lai don da thang cuoc dua, khong tra 500.
 */
@DisplayName("BookingService: xu ly DataIntegrityViolationException cua Idempotency-Key")
class BookingServiceIdempotencyTest {

    private static final String KEY = "idem-multi-instance";
    private static final LocalDateTime START = LocalDateTime.parse("2027-09-01T18:00:00");
    private static final LocalDateTime END = LocalDateTime.parse("2027-09-01T19:30:00");

    private BookingRepository repository;
    private PitchGateway pitchGateway;
    private BookingService service;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        pitchGateway = mock(PitchGateway.class);
        service = new BookingService(repository, pitchGateway);
        given(pitchGateway.getPitchById(1L))
                .willReturn(new PitchResponseDTO(1L, "San 5", new BigDecimal("300000.00"), "hoat_dong"));
        given(repository.countOverlappingBookings(anyLong(), any(), any())).willReturn(0L);
    }

    @Test
    @DisplayName("Instance khac vua luu cung khoa -> UNIQUE chan -> tra lai don da luu (replayed)")
    void uniqueViolationTraLaiDonDaLuu() {
        Booking winner = savedBooking(3L, 1L);
        given(repository.findByIdempotencyKey(KEY))
                .willReturn(Optional.empty(), Optional.empty(), Optional.of(winner));
        given(repository.save(any(Booking.class)))
                .willThrow(new DataIntegrityViolationException("Duplicate entry for key uq_booking_idempotency_key"));

        BookingResult result = service.createBooking(3L, new BookingRequest(1L, START, END), KEY);

        assertThat(result.replayed()).isTrue();
        assertThat(result.booking().getId()).isEqualTo(42L);
    }

    @Test
    @DisplayName("UNIQUE chan nhung don da luu la cua nguoi khac -> 409, khong lo don")
    void uniqueViolationKhacNguoi() {
        Booking winner = savedBooking(99L, 1L);
        given(repository.findByIdempotencyKey(KEY))
                .willReturn(Optional.empty(), Optional.empty(), Optional.of(winner));
        given(repository.save(any(Booking.class)))
                .willThrow(new DataIntegrityViolationException("Duplicate entry"));

        assertThatThrownBy(() -> service.createBooking(3L, new BookingRequest(1L, START, END), KEY))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("Da co don voi khoa -> tra lai ngay, khong goi Pitch Service")
    void daCoDonKhongGoiProvider() {
        given(repository.findByIdempotencyKey(KEY)).willReturn(Optional.of(savedBooking(3L, 1L)));

        BookingResult result = service.createBooking(3L, new BookingRequest(1L, START, END), KEY);

        assertThat(result.replayed()).isTrue();
        verify(pitchGateway, never()).getPitchById(anyLong());
        verify(repository, never()).save(any());
    }

    private Booking savedBooking(long userId, long pitchId) {
        return Booking.builder()
                .id(42L).userId(userId).pitchId(pitchId)
                .startTime(START).endTime(END)
                .totalPrice(new BigDecimal("450000.00"))
                .status(BookingStatus.cho_duyet)
                .idempotencyKey(KEY)
                .build();
    }
}
