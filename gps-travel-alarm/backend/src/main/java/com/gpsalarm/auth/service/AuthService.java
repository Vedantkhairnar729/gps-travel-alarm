package com.gpsalarm.auth.service;

import com.gpsalarm.auth.dto.AuthResponse;
import com.gpsalarm.auth.dto.LoginRequest;
import com.gpsalarm.auth.dto.LogoutRequest;
import com.gpsalarm.auth.dto.RefreshTokenRequest;
import com.gpsalarm.auth.dto.RegisterRequest;
import com.gpsalarm.auth.model.RefreshToken;
import com.gpsalarm.auth.repository.RefreshTokenRepository;
import com.gpsalarm.common.exception.DuplicateResourceException;
import com.gpsalarm.common.exception.UnauthorizedException;
import com.gpsalarm.common.util.TokenHashUtil;
import com.gpsalarm.config.JwtProperties;
import com.gpsalarm.security.JwtTokenProvider;
import com.gpsalarm.security.UserPrincipal;
import com.gpsalarm.user.dto.UserProfileResponse;
import com.gpsalarm.user.model.User;
import com.gpsalarm.user.model.UserRole;
import com.gpsalarm.user.repository.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final JwtProperties jwtProperties;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtTokenProvider jwtTokenProvider,
            JwtProperties jwtProperties
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtTokenProvider = jwtTokenProvider;
        this.jwtProperties = jwtProperties;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(UserRole.ROLE_USER);

        User savedUser = userRepository.save(user);
        return issueTokenPair(savedUser);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new UnauthorizedException("Invalid credentials"));

        return issueTokenPair(user);
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthResponse refresh(RefreshTokenRequest request) {
        String tokenHash = TokenHashUtil.sha256Hex(request.refreshToken().trim());
        RefreshToken existing = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        Instant now = Instant.now();
        if (existing.isRevoked()) {
            // Defend against refresh-token replay by revoking active sessions for the user.
            refreshTokenRepository.revokeAllActiveByUserId(existing.getUser().getId(), now);
            throw new UnauthorizedException("Refresh token has been revoked");
        }

        if (existing.getExpiresAt().isBefore(now)) {
            throw new UnauthorizedException("Refresh token has expired");
        }

        existing.setRevoked(true);
        existing.setRevokedAt(now);
        refreshTokenRepository.save(existing);

        return issueTokenPair(existing.getUser());
    }

    @Transactional
    public void logout(LogoutRequest request) {
        String tokenHash = TokenHashUtil.sha256Hex(request.refreshToken().trim());
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
            if (!token.isRevoked()) {
                token.setRevoked(true);
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    private AuthResponse issueTokenPair(User user) {
        UserPrincipal principal = UserPrincipal.from(user);
        String accessToken = jwtTokenProvider.generateAccessToken(principal);
        String rawRefreshToken = generateOpaqueRefreshToken();

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setTokenHash(TokenHashUtil.sha256Hex(rawRefreshToken));
        refreshToken.setExpiresAt(Instant.now().plusMillis(jwtProperties.refreshTokenExpirationMs()));
        refreshTokenRepository.save(refreshToken);

        return AuthResponse.bearer(
                accessToken,
                rawRefreshToken,
                jwtTokenProvider.getAccessTokenExpirationSeconds(),
                UserProfileResponse.from(user)
        );
    }

    private String generateOpaqueRefreshToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
