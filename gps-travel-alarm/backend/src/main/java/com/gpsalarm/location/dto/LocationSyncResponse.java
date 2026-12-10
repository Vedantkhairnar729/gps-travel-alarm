package com.gpsalarm.location.dto;

import com.gpsalarm.journey.model.JourneyStatus;

import java.util.UUID;

public record LocationSyncResponse(
        UUID journeyId,
        int acceptedCount,
        int filteredInaccurateCount,
        Double latestDistanceMeters,
        JourneyStatus journeyStatus
) {
}
