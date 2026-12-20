package com.pitchos.booking.repository;

import com.pitchos.booking.entity.TelegramOwnerBinding;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TelegramOwnerBindingRepository extends JpaRepository<TelegramOwnerBinding, Long> {
    List<TelegramOwnerBinding> findAllByOrderByUpdatedAtDesc();
}
