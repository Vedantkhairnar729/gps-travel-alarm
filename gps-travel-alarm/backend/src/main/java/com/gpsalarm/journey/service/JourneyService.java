package com.gpsalarm.journey.service;

import com.gpsalarm.alarm.model.AlarmStatus;
import com.gpsalarm.alarm.model.TravelAlarm;
import com.gpsalarm.common.exception.InvalidStateTransitionException;
import com.gpsalarm.common.exception.ResourceNotFoundException;
import com.gpsalarm.journey.dto.ArrivalReportRequest;
import com.gpsalarm.journey.dto.JourneyResponse;
import com.gpsalarm.journey.dto.StopJourneyRequest;
import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.model.JourneyStateMachine;
import com.gpsalarm.journey.model.JourneyStatus;
import com.gpsalarm.journey.repository.JourneyRepository;
import com.gpsalarm.notification.service.NotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class JourneyService {

    private final JourneyRepository journeyRepository;
    private final JourneyStateMachine journeyStateMachine;
    private final NotificationService notificationService;

    public JourneyService(
            JourneyRepository journeyRepository,
            JourneyStateMachine journeyStateMachine,
            NotificationService notificationService
    ) {
        this.journeyRepository = journeyRepository;
        this.journeyStateMachine = journeyStateMachine;
        this.notificationService = notificationService;
    }

    @Transactional
    public JourneyResponse startJourneyForAlarm(TravelAlarm alarm) {
        if (alarm.getStatus() != AlarmStatus.ACTIVE) {
            throw new InvalidStateTransitionException("Cannot start a journey for an inactive alarm");
        }
        if (journeyRepository.existsByAlarmIdAndJourneyStatusIn(alarm.getId(), JourneyStatus.ONGOING_STATUSES)) {
            throw new InvalidStateTransitionException("An ongoing journey already exists for this alarm");
        }

        Journey journey = new Journey();
        journey.setAlarm(alarm);
        journey.setUser(alarm.getUser());
        journey.setJourneyStatus(JourneyStatus.CREATED);
        journeyStateMachine.transition(journey, JourneyStatus.ACTIVE);
        journey.setStartedAt(Instant.now());

        Journey saved = journeyRepository.save(journey);
        return JourneyResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<JourneyResponse> getActiveJourneys(UUID userId) {
        return journeyRepository
                .findAllByUserIdAndJourneyStatusInOrderByCreatedAtDesc(userId, JourneyStatus.ONGOING_STATUSES)
                .stream()
                .map(JourneyResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<JourneyResponse> getJourneyHistory(UUID userId, Pageable pageable) {
        return journeyRepository
                .findAllByUserIdAndJourneyStatusInOrderByStartedAtDesc(
                        userId,
                        JourneyStatus.TERMINAL_STATUSES,
                        pageable
                )
                .map(JourneyResponse::from);
    }

    @Transactional
    public JourneyResponse reportArrival(UUID userId, UUID journeyId, ArrivalReportRequest request) {
        Journey journey = getOwnedJourney(userId, journeyId);

        if (journey.getJourneyStatus() == JourneyStatus.TRIGGERED) {
            notificationService.recordAlarmTriggered(journey, journey.getTriggeredAt());
            return JourneyResponse.from(journey);
        }

        journeyStateMachine.transition(journey, JourneyStatus.TRIGGERED);
        Instant triggeredAt = (request != null && request.triggeredAt() != null)
                ? request.triggeredAt()
                : Instant.now();
        journey.setTriggeredAt(triggeredAt);

        Journey saved = journeyRepository.save(journey);
        notificationService.recordAlarmTriggered(saved, triggeredAt);
        return JourneyResponse.from(saved);
    }

    @Transactional
    public JourneyResponse stopJourney(UUID userId, UUID journeyId, StopJourneyRequest request) {
        Journey journey = getOwnedJourney(userId, journeyId);
        Instant now = Instant.now();

        boolean wasTriggered = journey.getJourneyStatus() == JourneyStatus.TRIGGERED;
        boolean dismissed = request != null && Boolean.TRUE.equals(request.dismissed());

        JourneyStatus targetStatus = (wasTriggered || dismissed)
                ? JourneyStatus.COMPLETED
                : JourneyStatus.CANCELLED;

        journeyStateMachine.transition(journey, targetStatus);
        journey.setEndedAt(now);
        Journey saved = journeyRepository.save(journey);

        if (wasTriggered || dismissed) {
            notificationService.markDismissedForJourney(userId, journeyId, now);
        }
        return JourneyResponse.from(saved);
    }

    @Transactional
    public JourneyResponse pauseJourney(UUID userId, UUID journeyId) {
        Journey journey = getOwnedJourney(userId, journeyId);
        journeyStateMachine.transition(journey, JourneyStatus.PAUSED);
        return JourneyResponse.from(journeyRepository.save(journey));
    }

    @Transactional
    public JourneyResponse resumeJourney(UUID userId, UUID journeyId) {
        Journey journey = getOwnedJourney(userId, journeyId);
        journeyStateMachine.transition(journey, JourneyStatus.ACTIVE);
        return JourneyResponse.from(journeyRepository.save(journey));
    }

    @Transactional(readOnly = true)
    public Journey getOwnedJourney(UUID userId, UUID journeyId) {
        return journeyRepository.findByIdAndUserId(journeyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Journey not found"));
    }
}
