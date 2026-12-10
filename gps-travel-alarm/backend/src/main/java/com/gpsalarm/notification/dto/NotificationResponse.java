package com.gpsalarm.notification.dto;

import com.gpsalarm.notification.model.NotificationEvent;
import com.gpsalarm.notification.model.NotificationStatus;
import com.gpsalarm.notification.model.NotificationType;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        UUID journeyId,
        NotificationType type,
        NotificationStatus status,
        String message,
        Instant triggeredAt,
        Instant dismissedAt
) {
    public static NotificationResponse from(NotificationEvent event) {
        return new NotificationResponse(
                event.getId(),
                event.getJourney().getId(),
                event.getType(),
                event.getStatus(),
                event.getMessage(),
                event.getTriggeredAt(),
                event.getDismissedAt()
        );
    }
}
