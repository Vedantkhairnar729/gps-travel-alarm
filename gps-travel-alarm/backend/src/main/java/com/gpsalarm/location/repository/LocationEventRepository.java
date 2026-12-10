package com.gpsalarm.location.repository;

import com.gpsalarm.journey.model.JourneyStatus;
import com.gpsalarm.location.model.LocationEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.UUID;

public interface LocationEventRepository extends JpaRepository<LocationEvent, UUID> {

    @Modifying
    @Query("""
            DELETE FROM LocationEvent e
            WHERE e.recordedAt < :cutoff
              AND e.journey.id IN (
                  SELECT j.id FROM Journey j
                  WHERE j.journeyStatus IN :terminalStatuses
              )
            """)
    int deleteExpiredForTerminalJourneys(
            @Param("terminalStatuses") Collection<JourneyStatus> terminalStatuses,
            @Param("cutoff") Instant cutoff
    );
}
