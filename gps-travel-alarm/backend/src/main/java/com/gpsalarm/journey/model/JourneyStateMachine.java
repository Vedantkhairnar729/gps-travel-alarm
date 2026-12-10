package com.gpsalarm.journey.model;

import com.gpsalarm.common.exception.InvalidStateTransitionException;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class JourneyStateMachine {

    private static final Map<JourneyStatus, Set<JourneyStatus>> ALLOWED_TRANSITIONS =
            new EnumMap<>(JourneyStatus.class);

    static {
        ALLOWED_TRANSITIONS.put(
                JourneyStatus.CREATED,
                EnumSet.of(JourneyStatus.ACTIVE, JourneyStatus.CANCELLED, JourneyStatus.FAILED)
        );
        ALLOWED_TRANSITIONS.put(
                JourneyStatus.ACTIVE,
                EnumSet.of(
                        JourneyStatus.APPROACHING,
                        JourneyStatus.TRIGGERED,
                        JourneyStatus.PAUSED,
                        JourneyStatus.CANCELLED,
                        JourneyStatus.FAILED
                )
        );
        ALLOWED_TRANSITIONS.put(
                JourneyStatus.APPROACHING,
                EnumSet.of(
                        JourneyStatus.ACTIVE,
                        JourneyStatus.TRIGGERED,
                        JourneyStatus.PAUSED,
                        JourneyStatus.CANCELLED,
                        JourneyStatus.FAILED
                )
        );
        ALLOWED_TRANSITIONS.put(
                JourneyStatus.PAUSED,
                EnumSet.of(JourneyStatus.ACTIVE, JourneyStatus.CANCELLED, JourneyStatus.FAILED)
        );
        ALLOWED_TRANSITIONS.put(
                JourneyStatus.TRIGGERED,
                EnumSet.of(JourneyStatus.TRIGGERED, JourneyStatus.COMPLETED)
        );
        ALLOWED_TRANSITIONS.put(JourneyStatus.COMPLETED, EnumSet.noneOf(JourneyStatus.class));
        ALLOWED_TRANSITIONS.put(JourneyStatus.CANCELLED, EnumSet.noneOf(JourneyStatus.class));
        ALLOWED_TRANSITIONS.put(JourneyStatus.FAILED, EnumSet.noneOf(JourneyStatus.class));
    }

    public void transition(Journey journey, JourneyStatus target) {
        JourneyStatus current = journey.getJourneyStatus();
        Set<JourneyStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(current, EnumSet.noneOf(JourneyStatus.class));
        if (!allowed.contains(target)) {
            throw new InvalidStateTransitionException(
                    "Cannot transition journey from " + current + " to " + target
            );
        }
        journey.setJourneyStatus(target);
    }
}
