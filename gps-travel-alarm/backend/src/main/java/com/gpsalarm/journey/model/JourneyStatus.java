package com.gpsalarm.journey.model;

import java.util.EnumSet;
import java.util.Set;

public enum JourneyStatus {
    CREATED,
    ACTIVE,
    APPROACHING,
    TRIGGERED,
    PAUSED,
    COMPLETED,
    CANCELLED,
    FAILED;

    public static final Set<JourneyStatus> ONGOING_STATUSES = EnumSet.of(
            CREATED, ACTIVE, APPROACHING, TRIGGERED, PAUSED
    );

    public static final Set<JourneyStatus> TERMINAL_STATUSES = EnumSet.of(
            COMPLETED, CANCELLED, FAILED
    );

    public boolean isOngoing() {
        return ONGOING_STATUSES.contains(this);
    }

    public boolean isTerminal() {
        return TERMINAL_STATUSES.contains(this);
    }
}
