package com.gpsalarm.location.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record BatchLocationSyncRequest(
        @NotEmpty(message = "At least one location sample is required")
        @Size(max = 200, message = "Cannot sync more than 200 location samples per batch")
        @Valid
        @JsonAlias("samples")
        List<LocationSampleRequest> locations
) {
}
