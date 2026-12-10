package com.gpsalarm.journey.controller;

import com.gpsalarm.common.response.ApiResponse;
import com.gpsalarm.journey.dto.ArrivalReportRequest;
import com.gpsalarm.journey.dto.JourneyResponse;
import com.gpsalarm.journey.dto.StopJourneyRequest;
import com.gpsalarm.journey.service.JourneyService;
import com.gpsalarm.location.dto.BatchLocationSyncRequest;
import com.gpsalarm.location.dto.LocationSyncResponse;
import com.gpsalarm.location.service.LocationSyncService;
import com.gpsalarm.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journeys")
@Tag(name = "Journeys", description = "Active journey lifecycle, location sync, and history")
public class JourneyController {

    private final JourneyService journeyService;
    private final LocationSyncService locationSyncService;

    public JourneyController(JourneyService journeyService, LocationSyncService locationSyncService) {
        this.journeyService = journeyService;
        this.locationSyncService = locationSyncService;
    }

    @GetMapping("/active")
    @Operation(summary = "List ongoing journeys for the authenticated user")
    public ResponseEntity<ApiResponse<List<JourneyResponse>>> getActiveJourneys(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<JourneyResponse> journeys = journeyService.getActiveJourneys(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Active journeys retrieved", journeys));
    }

    @GetMapping("/history")
    @Operation(summary = "Get paginated terminal journey history for the authenticated user")
    public ResponseEntity<ApiResponse<Page<JourneyResponse>>> getJourneyHistory(
            @AuthenticationPrincipal UserPrincipal principal,
            Pageable pageable
    ) {
        Page<JourneyResponse> history = journeyService.getJourneyHistory(principal.getId(), pageable);
        return ResponseEntity.ok(ApiResponse.ok("Journey history retrieved", history));
    }

    @PostMapping("/{id}/locations")
    @Operation(summary = "Sync a batch of GPS location samples for an ongoing journey")
    public ResponseEntity<ApiResponse<LocationSyncResponse>> syncLocations(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody BatchLocationSyncRequest request
    ) {
        LocationSyncResponse response = locationSyncService.syncLocations(principal.getId(), id, request);
        return ResponseEntity.ok(ApiResponse.ok("Locations synced", response));
    }

    @PostMapping("/{id}/arrived")
    @Operation(summary = "Report arrival at destination and trigger proximity alarm")
    public ResponseEntity<ApiResponse<JourneyResponse>> reportArrival(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) @Valid ArrivalReportRequest request
    ) {
        JourneyResponse journey = journeyService.reportArrival(principal.getId(), id, request);
        return ResponseEntity.ok(ApiResponse.ok("Arrival recorded", journey));
    }

    @PostMapping("/{id}/stop")
    @Operation(summary = "Stop or dismiss an ongoing journey")
    public ResponseEntity<ApiResponse<JourneyResponse>> stopJourney(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) @Valid StopJourneyRequest request
    ) {
        JourneyResponse journey = journeyService.stopJourney(principal.getId(), id, request);
        return ResponseEntity.ok(ApiResponse.ok("Journey stopped", journey));
    }

    @PostMapping("/{id}/pause")
    @Operation(summary = "Pause an active or approaching journey")
    public ResponseEntity<ApiResponse<JourneyResponse>> pauseJourney(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        JourneyResponse journey = journeyService.pauseJourney(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Journey paused", journey));
    }

    @PostMapping("/{id}/resume")
    @Operation(summary = "Resume a paused journey")
    public ResponseEntity<ApiResponse<JourneyResponse>> resumeJourney(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        JourneyResponse journey = journeyService.resumeJourney(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Journey resumed", journey));
    }
}
