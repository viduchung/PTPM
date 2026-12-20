package com.pitchos.booking.repository;

import com.pitchos.booking.entity.TelegramBotSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TelegramBotSettingRepository extends JpaRepository<TelegramBotSetting, Long> {
}
