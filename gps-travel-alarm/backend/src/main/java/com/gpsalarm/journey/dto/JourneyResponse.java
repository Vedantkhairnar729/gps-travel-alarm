package com.gpsalarm.journey.dto;

import com.gpsalarm.alarm.model.TravelAlarm;
import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.model.JourneyStatus;

import java.time.Instant;
import java.util.UUID;

public record JourneyResponse(
        UUID id,
        UUID alarmId,
        String destinationName,
        double destinationLatitude,
        double destinationLongitude,
        int alertRadiusMeters,
        JourneyStatus journeyStatus,
        Instant startedAt,
        Instant triggeredAt,
        Instant endedAt,
        Instant createdAt
) {
    public static JourneyResponse from(Journey journey) {
        TravelAlarm alarm = journey.getAlarm();
        return new JourneyResponse(
                journey.getId(),
                alarm.getId(),
                alarm.getDestinationName(),
                alarm.getDestinationLatitude(),
                alarm.getDestinationLongitude(),
                alarm.getAlertRadiusMeters(),
                journey.getJourneyStatus(),
                journey.getStartedAt(),
                journey.getTriggeredAt(),
                journey.getEndedAt(),
                journey.getCreatedAt()
        );
    }
}
