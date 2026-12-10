package com.gpsalarm.common.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

class GeoDistanceUtilTest {

    @Test
    void returnsZeroForIdenticalCoordinates() {
        double distance = GeoDistanceUtil.calculateHaversineMeters(18.5289, 73.8744, 18.5289, 73.8744);
        assertThat(distance).isCloseTo(0.0, within(0.001));
    }

    @Test
    void calculatesKnownDistanceBetweenPuneAndMumbaiApproximately() {
        // Pune Station (18.5289, 73.8744) to Mumbai CSMT (18.9398, 72.8355) ~ 118.6 km
        double distance = GeoDistanceUtil.calculateHaversineMeters(18.5289, 73.8744, 18.9398, 72.8355);
        assertThat(distance).isBetween(117_000.0, 121_000.0);
    }

    @Test
    void rejectsOutOfBoundsCoordinates() {
        assertThatThrownBy(() -> GeoDistanceUtil.calculateHaversineMeters(91.0, 0.0, 0.0, 0.0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> GeoDistanceUtil.calculateHaversineMeters(0.0, 181.0, 0.0, 0.0))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
