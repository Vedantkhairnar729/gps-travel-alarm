package com.gpsalarm.alarm.controller;

import com.gpsalarm.alarm.dto.AlarmResponse;
import com.gpsalarm.alarm.dto.CreateAlarmRequest;
import com.gpsalarm.alarm.dto.UpdateAlarmRequest;
import com.gpsalarm.alarm.service.TravelAlarmService;
import com.gpsalarm.common.response.ApiResponse;
import com.gpsalarm.journey.dto.JourneyResponse;
import com.gpsalarm.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/alarms")
@Tag(name = "Travel Alarms", description = "Manage destination travel alarms and start journeys")
public class TravelAlarmController {

    private final TravelAlarmService travelAlarmService;

    public TravelAlarmController(TravelAlarmService travelAlarmService) {
        this.travelAlarmService = travelAlarmService;
    }

    @PostMapping
    @Operation(summary = "Create a new travel alarm")
    public ResponseEntity<ApiResponse<AlarmResponse>> createAlarm(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateAlarmRequest request
    ) {
        AlarmResponse response = travelAlarmService.createAlarm(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Travel alarm created", response));
    }

    @GetMapping
    @Operation(summary = "List all travel alarms for the authenticated user")
    public ResponseEntity<ApiResponse<List<AlarmResponse>>> listAlarms(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<AlarmResponse> alarms = travelAlarmService.listAlarms(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Travel alarms retrieved", alarms));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a travel alarm by ID")
    public ResponseEntity<ApiResponse<AlarmResponse>> getAlarm(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        AlarmResponse alarm = travelAlarmService.getAlarm(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Travel alarm retrieved", alarm));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a travel alarm")
    public ResponseEntity<ApiResponse<AlarmResponse>> updateAlarm(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateAlarmRequest request
    ) {
        AlarmResponse alarm = travelAlarmService.updateAlarm(principal.getId(), id, request);
        return ResponseEntity.ok(ApiResponse.ok("Travel alarm updated", alarm));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a travel alarm")
    public ResponseEntity<ApiResponse<Void>> deleteAlarm(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        travelAlarmService.deleteAlarm(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Travel alarm deleted", null));
    }

    @PostMapping("/{id}/start")
    @Operation(summary = "Start a journey for an active travel alarm")
    public ResponseEntity<ApiResponse<JourneyResponse>> startJourney(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        JourneyResponse journey = travelAlarmService.startJourney(principal.getId(), id);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Journey started", journey));
    }
}
