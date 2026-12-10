package com.gpsalarm.notification.controller;

import com.gpsalarm.common.response.ApiResponse;
import com.gpsalarm.notification.dto.NotificationResponse;
import com.gpsalarm.notification.service.NotificationService;
import com.gpsalarm.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications", description = "Notification history and alarm dismissal")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "List notification history for authenticated user")
    public ResponseEntity<ApiResponse<List<NotificationResponse>>> listNotifications(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<NotificationResponse> notifications = notificationService.getUserNotifications(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Notifications retrieved", notifications));
    }

    @PostMapping("/journeys/{journeyId}/dismiss")
    @Operation(summary = "Mark notifications for a journey as dismissed")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> dismissForJourney(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID journeyId
    ) {
        int dismissedCount = notificationService.markDismissedForJourney(
                principal.getId(),
                journeyId,
                Instant.now()
        );
        return ResponseEntity.ok(ApiResponse.ok(
                "Journey notifications dismissed",
                Map.of("dismissedCount", dismissedCount)
        ));
    }
}
