package com.pitchos.booking.exception;

import lombok.Getter;

/** Ném khi vượt giới hạn tần suất (429 Too Many Requests), kèm số giây cần chờ. */
@Getter
public class TooManyRequestsException extends RuntimeException {
    private final long retryAfterSeconds;

    public TooManyRequestsException(String message, long retryAfterSeconds) {
        super(message);
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
