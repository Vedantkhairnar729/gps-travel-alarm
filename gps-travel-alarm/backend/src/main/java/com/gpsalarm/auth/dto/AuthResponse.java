package com.gpsalarm.auth.dto;

import com.gpsalarm.user.dto.UserProfileResponse;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresInSeconds,
        UserProfileResponse user
) {
    public static AuthResponse bearer(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            UserProfileResponse user
    ) {
        return new AuthResponse(accessToken, refreshToken, "Bearer", expiresInSeconds, user);
    }
}
