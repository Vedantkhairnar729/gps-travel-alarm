package com.gpsalarm.alarm.dto;

import com.gpsalarm.alarm.model.AlarmStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateAlarmRequest(
        @NotBlank(message = "Destination name is required")
        @Size(min = 2, max = 200, message = "Destination name must be between 2 and 200 characters")
        String destinationName,

        @NotNull(message = "Destination latitude is required")
        @DecimalMin(value = "-90.0", message = "Latitude must be >= -90.0")
        @DecimalMax(value = "90.0", message = "Latitude must be <= 90.0")
        Double destinationLatitude,

        @NotNull(message = "Destination longitude is required")
        @DecimalMin(value = "-180.0", message = "Longitude must be >= -180.0")
        @DecimalMax(value = "180.0", message = "Longitude must be <= 180.0")
        Double destinationLongitude,

        @NotNull(message = "Alert radius is required")
        @Min(value = 100, message = "Alert radius must be at least 100 meters")
        @Max(value = 50000, message = "Alert radius must not exceed 50000 meters")
        Integer alertRadiusMeters,

        @NotNull(message = "Alarm status is required")
        AlarmStatus status
) {
}
