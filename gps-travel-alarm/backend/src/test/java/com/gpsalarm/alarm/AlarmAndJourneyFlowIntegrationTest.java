package com.gpsalarm.alarm;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gpsalarm.alarm.dto.CreateAlarmRequest;
import com.gpsalarm.alarm.dto.UpdateAlarmRequest;
import com.gpsalarm.alarm.model.AlarmStatus;
import com.gpsalarm.auth.dto.RegisterRequest;
import com.gpsalarm.journey.dto.ArrivalReportRequest;
import com.gpsalarm.journey.dto.StopJourneyRequest;
import com.gpsalarm.location.dto.BatchLocationSyncRequest;
import com.gpsalarm.location.dto.LocationSampleRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AlarmAndJourneyFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullAlarmJourneyLocationAndNotificationFlowWorksEndToEnd() throws Exception {
        String ownerToken = registerAndGetToken("Owner User", "owner.week2@example.com");
        String otherToken = registerAndGetToken("Other User", "other.week2@example.com");

        // 1. Validation error on bad coordinates and radius returns 400
        CreateAlarmRequest invalidAlarm = new CreateAlarmRequest("X", 95.0, -190.0, 50);
        mockMvc.perform(post("/api/v1/alarms")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidAlarm)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.destinationName").exists())
                .andExpect(jsonPath("$.fieldErrors.destinationLatitude").exists())
                .andExpect(jsonPath("$.fieldErrors.destinationLongitude").exists())
                .andExpect(jsonPath("$.fieldErrors.alertRadiusMeters").exists());

        // 2. Create alarm -> 201
        CreateAlarmRequest createAlarmReq = new CreateAlarmRequest(
                "Majestic Bus Station",
                12.9716,
                77.5946,
                500
        );
        MvcResult createAlarmResult = mockMvc.perform(post("/api/v1/alarms")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createAlarmReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.id").isNotEmpty())
                .andExpect(jsonPath("$.data.destinationName").value("Majestic Bus Station"))
                .andExpect(jsonPath("$.data.alertRadiusMeters").value(500))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andReturn();

        String alarmId = extractDataField(createAlarmResult, "id");

        // 3. List alarms -> 200
        mockMvc.perform(get("/api/v1/alarms")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].id").value(alarmId));

        // 4. Get alarm -> 200
        mockMvc.perform(get("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.destinationName").value("Majestic Bus Station"));

        // 5. Update alarm -> 200
        UpdateAlarmRequest updateAlarmReq = new UpdateAlarmRequest(
                "Majestic Terminal",
                12.9716,
                77.5946,
                600,
                AlarmStatus.ACTIVE
        );
        mockMvc.perform(put("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateAlarmReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.destinationName").value("Majestic Terminal"))
                .andExpect(jsonPath("$.data.alertRadiusMeters").value(600));

        // 6. Cross-user ownership check: OtherUser gets 404 on Owner's alarm
        mockMvc.perform(get("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));

        mockMvc.perform(put("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateAlarmReq)))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());

        // 7. Start journey -> 201 ACTIVE
        MvcResult startResult = mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").isNotEmpty())
                .andExpect(jsonPath("$.data.alarmId").value(alarmId))
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"))
                .andReturn();

        String journeyId = extractDataField(startResult, "id");

        // Duplicate start while ongoing returns 409 Conflict
        mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE_TRANSITION"));

        // Deleting alarm with ongoing journey returns 409 Conflict
        mockMvc.perform(delete("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE_TRANSITION"));

        // Active journeys endpoint shows the ongoing journey
        mockMvc.perform(get("/api/v1/journeys/active")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].id").value(journeyId));

        // OtherUser cannot sync locations on Owner's journey -> 404
        BatchLocationSyncRequest otherSync = new BatchLocationSyncRequest(List.of(
                new LocationSampleRequest(12.9726, 77.5946, 15.0, Instant.now())
        ));
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(otherSync)))
                .andExpect(status().isNotFound());

        // 8. Sync locations: filters inaccurate fix (>100m), accepts accurate fix inside radius (~111m <= 600m) -> APPROACHING
        Instant t1 = Instant.parse("2026-04-10T10:00:00Z");
        Instant t2 = Instant.parse("2026-04-10T10:00:10Z");
        BatchLocationSyncRequest approachingSync = new BatchLocationSyncRequest(List.of(
                new LocationSampleRequest(13.0500, 77.5946, 150.0, t1), // inaccurate -> filtered
                new LocationSampleRequest(12.9726, 77.5946, 12.0, t2)   // ~111m from destination -> APPROACHING
        ));
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(approachingSync)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyId").value(journeyId))
                .andExpect(jsonPath("$.data.acceptedCount").value(1))
                .andExpect(jsonPath("$.data.filteredInaccurateCount").value(1))
                .andExpect(jsonPath("$.data.latestDistanceMeters", lessThanOrEqualTo(600.0)))
                .andExpect(jsonPath("$.data.journeyStatus").value("APPROACHING"));

        // 9. Sync location outside radius (~1112m > 600m) -> transitions APPROACHING back to ACTIVE
        Instant t3 = Instant.parse("2026-04-10T10:00:20Z");
        BatchLocationSyncRequest outsideSync = new BatchLocationSyncRequest(List.of(
                new LocationSampleRequest(12.9816, 77.5946, 10.0, t3)
        ));
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(outsideSync)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acceptedCount").value(1))
                .andExpect(jsonPath("$.data.filteredInaccurateCount").value(0))
                .andExpect(jsonPath("$.data.latestDistanceMeters", greaterThan(600.0)))
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"));

        // 10. Pause -> Resume
        mockMvc.perform(post("/api/v1/journeys/{id}/pause", journeyId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("PAUSED"));

        mockMvc.perform(post("/api/v1/journeys/{id}/resume", journeyId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"));

        // 11. Report arrival twice -> TRIGGERED and idempotent single notification
        ArrivalReportRequest arrivalRequest = new ArrivalReportRequest(
                12.9718,
                77.5946,
                8.0,
                Instant.parse("2026-04-10T10:05:00Z")
        );
        mockMvc.perform(post("/api/v1/journeys/{id}/arrived", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(arrivalRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("TRIGGERED"))
                .andExpect(jsonPath("$.data.triggeredAt").isNotEmpty());

        mockMvc.perform(post("/api/v1/journeys/{id}/arrived", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(arrivalRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("TRIGGERED"));

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].journeyId").value(journeyId))
                .andExpect(jsonPath("$.data[0].type").value("PROXIMITY_ALARM"))
                .andExpect(jsonPath("$.data[0].status").value("TRIGGERED"));

        // 12. Stop triggered journey -> COMPLETED, notification dismissed, appears in history
        mockMvc.perform(post("/api/v1/journeys/{id}/stop", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StopJourneyRequest(true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.data.endedAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].status").value("DISMISSED"))
                .andExpect(jsonPath("$.data[0].dismissedAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/journeys/active")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        mockMvc.perform(get("/api/v1/journeys/history")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].id").value(journeyId))
                .andExpect(jsonPath("$.data.content[0].journeyStatus").value("COMPLETED"));

        // 13. Start a second journey, stop before arrival -> CANCELLED, then delete alarm -> 200
        MvcResult secondStartResult = mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"))
                .andReturn();

        String secondJourneyId = extractDataField(secondStartResult, "id");

        mockMvc.perform(post("/api/v1/journeys/{id}/stop", secondJourneyId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("CANCELLED"))
                .andExpect(jsonPath("$.data.endedAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/journeys/history")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(2)))
                .andExpect(jsonPath("$.data.content[0].id").value(secondJourneyId))
                .andExpect(jsonPath("$.data.content[0].journeyStatus").value("CANCELLED"));

        mockMvc.perform(delete("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    private String registerAndGetToken(String name, String email) throws Exception {
        RegisterRequest req = new RegisterRequest(name, email, "Password123!");
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("accessToken").asText();
    }

    private String extractDataField(MvcResult result, String field) throws Exception {
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path(field).asText();
    }
}
