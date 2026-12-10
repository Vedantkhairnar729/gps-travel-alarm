package com.gpsalarm.alarm.repository;

import com.gpsalarm.alarm.model.TravelAlarm;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TravelAlarmRepository extends JpaRepository<TravelAlarm, UUID> {

    List<TravelAlarm> findAllByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<TravelAlarm> findByIdAndUserId(UUID id, UUID userId);
}
