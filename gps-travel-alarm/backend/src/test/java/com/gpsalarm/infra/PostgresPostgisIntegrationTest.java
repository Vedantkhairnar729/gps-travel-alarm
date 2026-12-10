package com.gpsalarm.infra;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gpsalarm.alarm.dto.CreateAlarmRequest;
import com.gpsalarm.auth.dto.RegisterRequest;
import com.gpsalarm.journey.dto.ArrivalReportRequest;
import com.gpsalarm.journey.dto.StopJourneyRequest;
import com.gpsalarm.location.dto.BatchLocationSyncRequest;
import com.gpsalarm.location.dto.LocationSampleRequest;
import com.gpsalarm.location.repository.LocationEventRepository;
import com.gpsalarm.location.service.LocationSyncService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@TestPropertySource(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.enabled=true",
        "app.jwt.secret=testcontainers-postgis-secret-key-with-at-least-256-bits-2026"
})
class PostgresPostgisIntegrationTest {

    private static final DockerImageName POSTGIS_IMAGE =
            DockerImageName.parse("postgis/postgis:16-3.4").asCompatibleSubstituteFor("postgres");

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(POSTGIS_IMAGE)
            .withDatabaseName("gps_alarm")
            .withUsername("gps_alarm_user")
            .withPassword("gps_alarm_pass");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private LocationEventRepository locationEventRepository;

    @Autowired
    private LocationSyncService locationSyncService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void flywaySchemaEndToEndFlowAndRetentionPurgeWorkOnRealPostgis() throws Exception {
        // Verify PostGIS + pgcrypto extensions and Flyway schema are active
        Integer postgisCheck = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM pg_extension WHERE extname IN ('postgis', 'pgcrypto')",
                Integer.class
        );
        assertThat(postgisCheck).isGreaterThanOrEqualTo(1);

        // Register user
        RegisterRequest registerReq = new RegisterRequest("Postgres Tester", "pg.tester@example.com", "Password123!");
        MvcResult authRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(authRes.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        // Create alarm
        CreateAlarmRequest alarmReq = new CreateAlarmRequest("Yeshwantpur", 13.0285, 77.5400, 500);
        MvcResult alarmRes = mockMvc.perform(post("/api/v1/alarms")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(alarmReq)))
                .andExpect(status().isCreated())
                .andReturn();

        String alarmId = objectMapper.readTree(alarmRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // Start journey
        MvcResult journeyRes = mockMvc.perform(post("/api/v1/alarms/{id}/start", alarmId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.journeyStatus").value("ACTIVE"))
                .andReturn();

        String journeyId = objectMapper.readTree(journeyRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // Sync location inside radius
        BatchLocationSyncRequest syncReq = new BatchLocationSyncRequest(List.of(
                new LocationSampleRequest(13.0290, 77.5400, 10.0, Instant.now())
        ));
        mockMvc.perform(post("/api/v1/journeys/{id}/locations", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(syncReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("APPROACHING"));

        // Report arrival & stop journey
        mockMvc.perform(post("/api/v1/journeys/{id}/arrived", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ArrivalReportRequest(13.0286, 77.5400, 8.0, Instant.now())
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("TRIGGERED"));

        mockMvc.perform(post("/api/v1/journeys/{id}/stop", journeyId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new StopJourneyRequest(true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.journeyStatus").value("COMPLETED"));

        // Age the location_event beyond 30 days and verify purgeExpiredLocationEvents removes it
        Instant fortyDaysAgo = Instant.now().minus(40, ChronoUnit.DAYS);
        jdbcTemplate.update(
                "UPDATE location_events SET recorded_at = ? WHERE journey_id = ?",
                Timestamp.from(fortyDaysAgo),
                UUID.fromString(journeyId)
        );
        assertThat(locationEventRepository.count()).isEqualTo(1L);

        locationSyncService.purgeExpiredLocationEvents();
        assertThat(locationEventRepository.count()).isZero();

        // Delete alarm (PostgreSQL ON DELETE CASCADE removes terminal journey + notifications)
        mockMvc.perform(delete("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/alarms/{id}", alarmId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }
}
