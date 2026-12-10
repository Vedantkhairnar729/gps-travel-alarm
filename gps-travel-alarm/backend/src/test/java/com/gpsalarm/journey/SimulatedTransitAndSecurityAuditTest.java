package com.gpsalarm.journey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gpsalarm.alarm.dto.CreateAlarmRequest;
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
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SimulatedTransitAndSecurityAuditTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void securityAuditEnforcesAuthTamperedJwtOwnershipAndBatchSizeLimits() throws Exception {
        // 1. Unauthenticated access on all protected endpoints returns 401
        for (String endpoint : List.of(
                "/api/v1/users/me",
                "/api/v1/alarms",
                "/api/v1/journeys/active",
                "/api/v1/journeys/history",
                "/api/v1/notifications"
        )) {
            mockMvc.perform(get(endpoint))
                    .andExpect(status().isUnauthorized());
        }

        // 2. Tampered / malformed JWT returns 401
        mockMvc.perform(get("/api/v1/alarms")
                        .header("Authorization", "Bearer tampered.jwt.signature"))
                .andExpect(status().isUnauthorized());

        String ownerToken = registerAndGetToken("Audit Owner", "audit.owner@example.com");
        String attackerToken = registerAndGetToken("Audit Attacker", "audit.attacker@example.com");

        MvcResult alarmRes = mockMvc.perform(post("/api/v1/alarms")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateAlarmRequest("Central Railway Station", 12.9780, 77.5713, 500)
                        )))
                .andExpect(status().isCreated())
                .andReturn();
        String alarmId = extractDataField(alarmRes, "id");

        MvcResult journeyRes = mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated())
                .andReturn();
        String journeyId = extractDataField(journeyRes, "id");

        // 3. Cross-user isolation across journey & notification mutations -> 404
        mockMvc.perform(post("/api/v1/journeys/{id}/pause", journeyId)
                        .header("Authorization", "Bearer " + attackerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/journeys/{id}/resume", journeyId)
                        .header("Authorization", "Bearer " + attackerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/journeys/{id}/arrived", journeyId)
                        .header("Authorization", "Bearer " + attackerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/journeys/{id}/stop", journeyId)
                        .header("Authorization", "Bearer " + attackerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/notifications/journeys/{id}/dismiss", journeyId)
                        .header("Authorization", "Bearer " + attackerToken))
                .andExpect(status().isNotFound());

        // 4. Oversized batch (> 200 location samples) is rejected with 400 VALIDATION_ERROR
        List<LocationSampleRequest> oversized = new ArrayList<>(201);
        Instant base = Instant.parse("2026-12-10T09:00:00Z");
        for (int i = 0; i < 201; i++) {
            oversized.add(new LocationSampleRequest(12.9900, 77.5713, 10.0, base.plusSeconds(i)));
        }
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BatchLocationSyncRequest(oversized))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void simulatedTrainRouteWithOutOfOrderBatchAndLatencyCheckMeetsSla() throws Exception {
        String token = registerAndGetToken("Train Commuter", "train.commuter@example.com");

        MvcResult alarmRes = mockMvc.perform(post("/api/v1/alarms")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateAlarmRequest("KR Puram Railway Station", 13.0012, 77.6750, 500)
                        )))
                .andExpect(status().isCreated())
                .andReturn();
        String alarmId = extractDataField(alarmRes, "id");

        MvcResult journeyRes = mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andReturn();
        String journeyId = extractDataField(journeyRes, "id");

        // Simulate 20 location sync requests approaching station and measure p95 latency (< 500 ms)
        Instant t0 = Instant.parse("2026-12-10T09:30:00Z");
        List<Long> latenciesMs = new ArrayList<>();
        for (int step = 0; step < 20; step++) {
            double lat = 13.0500 - (step * 0.0025); // moves from ~5.4km down to ~130m
            BatchLocationSyncRequest batch = new BatchLocationSyncRequest(List.of(
                    new LocationSampleRequest(lat, 77.6750, 15.0, t0.plusSeconds(step * 10L))
            ));

            long startNs = System.nanoTime();
            mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(batch)))
                    .andExpect(status().isOk());
            long elapsedMs = (System.nanoTime() - startNs) / 1_000_000L;
            latenciesMs.add(elapsedMs);
        }

        Collections.sort(latenciesMs);
        long p95Ms = latenciesMs.get((int) Math.ceil(0.95 * latenciesMs.size()) - 1);
        assertThat(p95Ms).isLessThan(500L);

        // Verify out-of-order offline recovery batch sorts by recordedAt cleanly:
        // earlier point inside radius, latest timestamp outside -> ACTIVE
        BatchLocationSyncRequest outOfOrderBatch = new BatchLocationSyncRequest(List.of(
                new LocationSampleRequest(13.0200, 77.6750, 10.0, t0.plusSeconds(300)), // newer, ~2.1 km away
                new LocationSampleRequest(13.0015, 77.6750, 10.0, t0.plusSeconds(250)), // older, ~33 m away
                new LocationSampleRequest(13.0012, 77.6750, 220.0, t0.plusSeconds(310)) // inaccurate -> filtered
        ));
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(outOfOrderBatch)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acceptedCount").value(2))
                .andExpect(jsonPath("$.data.filteredInaccurateCount").value(1))
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"));

        // Report arrival & complete
        mockMvc.perform(post("/api/v1/journeys/{id}/arrived", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ArrivalReportRequest(13.0014, 77.6750, 8.0, t0.plusSeconds(400))
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("TRIGGERED"));

        mockMvc.perform(post("/api/v1/journeys/{id}/stop", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StopJourneyRequest(true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("COMPLETED"));
    }

    private String registerAndGetToken(String name, String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(name, email, "Password123!"))))
                .andExpect(status().isCreated())
                .andReturn();
        return extractDataField(result, "accessToken");
    }

    private String extractDataField(MvcResult result, String field) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path(field).asText();
    }
}
