package com.gpsalarm.notification.service;

import com.gpsalarm.common.exception.ResourceNotFoundException;
import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.repository.JourneyRepository;
import com.gpsalarm.notification.dto.NotificationResponse;
import com.gpsalarm.notification.model.NotificationEvent;
import com.gpsalarm.notification.model.NotificationStatus;
import com.gpsalarm.notification.model.NotificationType;
import com.gpsalarm.notification.repository.NotificationEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationEventRepository notificationEventRepository;
    private final JourneyRepository journeyRepository;

    public NotificationService(
            NotificationEventRepository notificationEventRepository,
            JourneyRepository journeyRepository
    ) {
        this.notificationEventRepository = notificationEventRepository;
        this.journeyRepository = journeyRepository;
    }

    /**
     * Records a proximity alarm notification idempotently (at most once per journey).
     */
    @Transactional
    public NotificationEvent recordAlarmTriggered(Journey journey, Instant triggeredAt) {
        return notificationEventRepository
                .findFirstByJourneyIdAndType(journey.getId(), NotificationType.PROXIMITY_ALARM)
                .orElseGet(() -> {
                    NotificationEvent event = new NotificationEvent();
                    event.setJourney(journey);
                    event.setUser(journey.getUser());
                    event.setType(NotificationType.PROXIMITY_ALARM);
                    event.setStatus(NotificationStatus.TRIGGERED);
                    event.setMessage("Approaching destination: " + journey.getAlarm().getDestinationName());
                    event.setTriggeredAt(triggeredAt != null ? triggeredAt : Instant.now());
                    return notificationEventRepository.save(event);
                });
    }

    @Transactional
    public int markDismissedForJourney(UUID userId, UUID journeyId, Instant dismissedAt) {
        journeyRepository.findByIdAndUserId(journeyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Journey not found"));

        Instant effectiveDismissedAt = dismissedAt != null ? dismissedAt : Instant.now();
        List<NotificationEvent> events = notificationEventRepository
                .findAllByJourneyIdOrderByTriggeredAtDesc(journeyId);

        int updated = 0;
        for (NotificationEvent event : events) {
            if (event.getStatus() != NotificationStatus.DISMISSED) {
                event.setStatus(NotificationStatus.DISMISSED);
                event.setDismissedAt(effectiveDismissedAt);
                notificationEventRepository.save(event);
                updated++;
            }
        }
        return updated;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(UUID userId) {
        return notificationEventRepository.findAllByUserIdOrderByTriggeredAtDesc(userId)
                .stream()
                .map(NotificationResponse::from)
                .toList();
    }
}
