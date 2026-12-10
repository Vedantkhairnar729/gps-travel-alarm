package com.gpsalarm.journey.repository;

import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.model.JourneyStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JourneyRepository extends JpaRepository<Journey, UUID> {

    @EntityGraph(attributePaths = "alarm")
    Optional<Journey> findByIdAndUserId(UUID id, UUID userId);

    boolean existsByAlarmIdAndJourneyStatusIn(UUID alarmId, Collection<JourneyStatus> statuses);

    @EntityGraph(attributePaths = "alarm")
    List<Journey> findAllByUserIdAndJourneyStatusInOrderByCreatedAtDesc(
            UUID userId,
            Collection<JourneyStatus> statuses
    );

    @EntityGraph(attributePaths = "alarm")
    Page<Journey> findAllByUserIdAndJourneyStatusInOrderByStartedAtDesc(
            UUID userId,
            Collection<JourneyStatus> statuses,
            Pageable pageable
    );
}
