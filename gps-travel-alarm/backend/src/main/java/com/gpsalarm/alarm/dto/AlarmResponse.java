package com.gpsalarm.alarm.dto;

import com.gpsalarm.alarm.model.AlarmStatus;
import com.gpsalarm.alarm.model.TravelAlarm;

import java.time.Instant;
import java.util.UUID;

public record AlarmResponse(
        UUID id,
        String destinationName,
        double destinationLatitude,
        double destinationLongitude,
        int alertRadiusMeters,
        AlarmStatus status,
        Instant createdAt,
        Instant updatedAt
) {
    public static AlarmResponse from(TravelAlarm alarm) {
        return new AlarmResponse(
                alarm.getId(),
                alarm.getDestinationName(),
                alarm.getDestinationLatitude(),
                alarm.getDestinationLongitude(),
                alarm.getAlertRadiusMeters(),
                alarm.getStatus(),
                alarm.getCreatedAt(),
                alarm.getUpdatedAt()
        );
    }
}
