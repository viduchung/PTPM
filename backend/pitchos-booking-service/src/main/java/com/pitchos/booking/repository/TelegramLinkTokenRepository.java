package com.pitchos.booking.repository;

import com.pitchos.booking.entity.TelegramLinkToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TelegramLinkTokenRepository extends JpaRepository<TelegramLinkToken, Long> {

    Optional<TelegramLinkToken> findByToken(String token);

    Optional<TelegramLinkToken> findTopByOwnerIdOrderByCreatedAtDesc(Long ownerId);

    List<TelegramLinkToken> findByOwnerIdAndUsedFalse(Long ownerId);

    List<TelegramLinkToken> findAllByOrderByCreatedAtDesc();
}
