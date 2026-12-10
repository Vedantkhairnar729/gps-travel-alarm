package com.gpsalarm.alarm.service;

import com.gpsalarm.alarm.dto.AlarmResponse;
import com.gpsalarm.alarm.dto.CreateAlarmRequest;
import com.gpsalarm.alarm.dto.UpdateAlarmRequest;
import com.gpsalarm.alarm.model.AlarmStatus;
import com.gpsalarm.alarm.model.TravelAlarm;
import com.gpsalarm.alarm.repository.TravelAlarmRepository;
import com.gpsalarm.common.exception.InvalidStateTransitionException;
import com.gpsalarm.common.exception.ResourceNotFoundException;
import com.gpsalarm.journey.dto.JourneyResponse;
import com.gpsalarm.journey.model.JourneyStatus;
import com.gpsalarm.journey.repository.JourneyRepository;
import com.gpsalarm.journey.service.JourneyService;
import com.gpsalarm.user.model.User;
import com.gpsalarm.user.service.UserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class TravelAlarmService {

    private final TravelAlarmRepository travelAlarmRepository;
    private final JourneyRepository journeyRepository;
    private final UserService userService;
    private final JourneyService journeyService;

    public TravelAlarmService(
            TravelAlarmRepository travelAlarmRepository,
            JourneyRepository journeyRepository,
            UserService userService,
            JourneyService journeyService
    ) {
        this.travelAlarmRepository = travelAlarmRepository;
        this.journeyRepository = journeyRepository;
        this.userService = userService;
        this.journeyService = journeyService;
    }

    @Transactional
    public AlarmResponse createAlarm(UUID ownerId, CreateAlarmRequest input) {
        User owner = userService.getById(ownerId);

        TravelAlarm entity = new TravelAlarm();
        entity.setUser(owner);
        entity.setDestinationName(input.destinationName().trim());
        entity.setDestinationLatitude(input.destinationLatitude());
        entity.setDestinationLongitude(input.destinationLongitude());
        entity.setAlertRadiusMeters(input.alertRadiusMeters());
        entity.setStatus(AlarmStatus.ACTIVE);

        return AlarmResponse.from(travelAlarmRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<AlarmResponse> listAlarms(UUID ownerId) {
        return travelAlarmRepository.findAllByUserIdOrderByCreatedAtDesc(ownerId)
                .stream()
                .map(AlarmResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public AlarmResponse getAlarm(UUID ownerId, UUID alarmId) {
        return AlarmResponse.from(findOwnedAlarm(ownerId, alarmId));
    }

    @Transactional
    public AlarmResponse updateAlarm(UUID ownerId, UUID alarmId, UpdateAlarmRequest input) {
        TravelAlarm entity = findOwnedAlarm(ownerId, alarmId);
        entity.setDestinationName(input.destinationName().trim());
        entity.setDestinationLatitude(input.destinationLatitude());
        entity.setDestinationLongitude(input.destinationLongitude());
        entity.setAlertRadiusMeters(input.alertRadiusMeters());
        entity.setStatus(input.status());
        return AlarmResponse.from(travelAlarmRepository.save(entity));
    }

    @Transactional
    public void deleteAlarm(UUID ownerId, UUID alarmId) {
        TravelAlarm entity = findOwnedAlarm(ownerId, alarmId);
        if (journeyRepository.existsByAlarmIdAndJourneyStatusIn(alarmId, JourneyStatus.ONGOING_STATUSES)) {
            throw new InvalidStateTransitionException("Stop the ongoing journey before deleting this alarm");
        }
        travelAlarmRepository.delete(entity);
    }

    @Transactional
    public JourneyResponse startJourney(UUID ownerId, UUID alarmId) {
        TravelAlarm entity = findOwnedAlarm(ownerId, alarmId);
        return journeyService.startJourneyForAlarm(entity);
    }

    private TravelAlarm findOwnedAlarm(UUID ownerId, UUID alarmId) {
        return travelAlarmRepository.findByIdAndUserId(alarmId, ownerId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel alarm not found"));
    }
}
