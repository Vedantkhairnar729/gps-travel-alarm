package com.gpsalarm.location.service;

import com.gpsalarm.alarm.model.TravelAlarm;
import com.gpsalarm.common.exception.InvalidStateTransitionException;
import com.gpsalarm.common.util.GeoDistanceUtil;
import com.gpsalarm.journey.model.Journey;
import com.gpsalarm.journey.model.JourneyStateMachine;
import com.gpsalarm.journey.model.JourneyStatus;
import com.gpsalarm.journey.repository.JourneyRepository;
import com.gpsalarm.journey.service.JourneyService;
import com.gpsalarm.location.dto.BatchLocationSyncRequest;
import com.gpsalarm.location.dto.LocationSampleRequest;
import com.gpsalarm.location.dto.LocationSyncResponse;
import com.gpsalarm.location.model.LocationEvent;
import com.gpsalarm.location.repository.LocationEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class LocationSyncService {

    private static final Logger log = LoggerFactory.getLogger(LocationSyncService.class);

    private final LocationEventRepository locationEventRepository;
    private final JourneyRepository journeyRepository;
    private final JourneyService journeyService;
    private final JourneyStateMachine journeyStateMachine;
    private final double maxAccuracyMeters;
    private final long retentionDays;

    public LocationSyncService(
            LocationEventRepository locationEventRepository,
            JourneyRepository journeyRepository,
            JourneyService journeyService,
            JourneyStateMachine journeyStateMachine,
            @Value("${app.location.max-accuracy-meters:100.0}") double maxAccuracyMeters,
            @Value("${app.location.retention-days:30}") long retentionDays
    ) {
        this.locationEventRepository = locationEventRepository;
        this.journeyRepository = journeyRepository;
        this.journeyService = journeyService;
        this.journeyStateMachine = journeyStateMachine;
        this.maxAccuracyMeters = maxAccuracyMeters;
        this.retentionDays = retentionDays;
    }

    @Transactional
    public LocationSyncResponse syncLocations(UUID userId, UUID journeyId, BatchLocationSyncRequest request) {
        Journey journey = journeyService.getOwnedJourney(userId, journeyId);
        if (journey.getJourneyStatus().isTerminal()) {
            throw new InvalidStateTransitionException(
                    "Cannot sync locations for a terminal journey in status " + journey.getJourneyStatus()
            );
        }

        List<LocationSampleRequest> validSamples = new ArrayList<>();
        int filteredInaccurateCount = 0;

        for (LocationSampleRequest sample : request.locations()) {
            if (sample.accuracyMeters() > maxAccuracyMeters) {
                filteredInaccurateCount++;
            } else {
                validSamples.add(sample);
            }
        }

        validSamples.sort(Comparator.comparing(LocationSampleRequest::recordedAt));

        TravelAlarm alarm = journey.getAlarm();
        Instant now = Instant.now();
        List<LocationEvent> eventsToSave = new ArrayList<>(validSamples.size());
        Double latestDistanceMeters = null;

        for (LocationSampleRequest sample : validSamples) {
            double distanceMeters = GeoDistanceUtil.calculateHaversineMeters(
                    sample.latitude(),
                    sample.longitude(),
                    alarm.getDestinationLatitude(),
                    alarm.getDestinationLongitude()
            );

            LocationEvent event = new LocationEvent();
            event.setJourney(journey);
            event.setLatitude(sample.latitude());
            event.setLongitude(sample.longitude());
            event.setAccuracyMeters(sample.accuracyMeters());
            event.setDistanceToDestinationMeters(distanceMeters);
            event.setRecordedAt(sample.recordedAt());
            event.setSyncedAt(now);

            eventsToSave.add(event);
            latestDistanceMeters = distanceMeters;
        }

        if (!eventsToSave.isEmpty()) {
            locationEventRepository.saveAll(eventsToSave);
            updateProximityStatus(journey, alarm, latestDistanceMeters);
        }

        return new LocationSyncResponse(
                journey.getId(),
                eventsToSave.size(),
                filteredInaccurateCount,
                latestDistanceMeters,
                journey.getJourneyStatus()
        );
    }

    private void updateProximityStatus(Journey journey, TravelAlarm alarm, double latestDistanceMeters) {
        boolean withinRadius = latestDistanceMeters <= alarm.getAlertRadiusMeters();
        JourneyStatus currentStatus = journey.getJourneyStatus();

        if (currentStatus == JourneyStatus.ACTIVE && withinRadius) {
            journeyStateMachine.transition(journey, JourneyStatus.APPROACHING);
            journeyRepository.save(journey);
        } else if (currentStatus == JourneyStatus.APPROACHING && !withinRadius) {
            journeyStateMachine.transition(journey, JourneyStatus.ACTIVE);
            journeyRepository.save(journey);
        }
    }

    @Scheduled(cron = "0 0 3 * * *")
    @Transactional
    public void purgeExpiredLocationEvents() {
        Instant cutoff = Instant.now().minus(retentionDays, ChronoUnit.DAYS);
        int deleted = locationEventRepository.deleteExpiredForTerminalJourneys(
                JourneyStatus.TERMINAL_STATUSES,
                cutoff
        );
        log.info("Purged {} expired location event(s) older than {} days", deleted, retentionDays);
    }
}
