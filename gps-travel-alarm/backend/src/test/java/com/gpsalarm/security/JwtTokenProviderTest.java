package com.gpsalarm.security;

import com.gpsalarm.config.JwtProperties;
import com.gpsalarm.user.model.UserRole;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JwtTokenProviderTest {

    @Test
    void generatesAndValidatesAccessToken() {
        JwtProperties props = new JwtProperties(
                "unit-test-secret-key-with-at-least-256-bits-for-jwt-signing-2026",
                "gps-travel-alarm-test",
                900_000L,
                604_800_000L
        );
        JwtTokenProvider provider = new JwtTokenProvider(props);
        UUID userId = UUID.randomUUID();
        UserPrincipal principal = new UserPrincipal(userId, "Alice", "alice@example.com", "hash", UserRole.ROLE_USER);

        String token = provider.generateAccessToken(principal);

        assertThat(provider.validateToken(token)).isTrue();
        assertThat(provider.extractUserId(token)).isEqualTo(userId);
        assertThat(provider.validateToken(token + "tampered")).isFalse();
    }

    @Test
    void rejectsExpiredToken() {
        JwtProperties expiredProps = new JwtProperties(
                "unit-test-secret-key-with-at-least-256-bits-for-jwt-signing-2026",
                "gps-travel-alarm-test",
                -10_000L,
                604_800_000L
        );
        JwtTokenProvider provider = new JwtTokenProvider(expiredProps);
        UserPrincipal principal = new UserPrincipal(
                UUID.randomUUID(), "Bob", "bob@example.com", "hash", UserRole.ROLE_USER
        );

        String token = provider.generateAccessToken(principal);

        assertThat(provider.validateToken(token)).isFalse();
    }
}
