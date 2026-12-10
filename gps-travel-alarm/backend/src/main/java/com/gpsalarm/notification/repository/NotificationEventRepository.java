package com.gpsalarm.notification.repository;

import com.gpsalarm.notification.model.NotificationEvent;
import com.gpsalarm.notification.model.NotificationType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationEventRepository extends JpaRepository<NotificationEvent, UUID> {

    Optional<NotificationEvent> findFirstByJourneyIdAndType(UUID journeyId, NotificationType type);

    @EntityGraph(attributePaths = {"journey", "journey.alarm"})
    List<NotificationEvent> findAllByUserIdOrderByTriggeredAtDesc(UUID userId);

    List<NotificationEvent> findAllByJourneyIdOrderByTriggeredAtDesc(UUID journeyId);
}
