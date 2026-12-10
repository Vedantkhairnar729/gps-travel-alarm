# Low-Level Design (LLD)
# GPS Travel Alarm

**Version:** 1.0  
**Status:** Phase 2 – Planning Baseline  

---

## 1. Backend Package & Class Design (`com.gpsalarm`)

### 1.1 `common` Package
- `com.gpsalarm.common.response.ApiResponse<T>`
  - Fields: `boolean success`, `String message`, `T data`, `Instant timestamp`
  - Static factories: `ok(T data)`, `ok(String message, T data)`, `created(T data)`
- `com.gpsalarm.common.response.ErrorResponse`
  - Fields: `Instant timestamp`, `int status`, `String error`, `String code`, `String message`, `String path`, `Map<String, String> fieldErrors`
- `com.gpsalarm.common.exception`
  - `ResourceNotFoundException` (`404`)
  - `DuplicateResourceException` (`409`)
  - `UnauthorizedException` (`401`)
  - `ForbiddenOperationException` (`403`)
  - `InvalidStateTransitionException` (`409`)
  - `BadRequestException` (`400`)
  - `GlobalExceptionHandler` (`@RestControllerAdvice`) handling domain exceptions, `MethodArgumentNotValidException`, `AccessDeniedException`, `AuthenticationException`, and fallback `Exception`.
- `com.gpsalarm.common.util.GeoDistanceUtil`
  - `public static final double EARTH_RADIUS_METERS = 6_371_000.0;`
  - `public static double calculateHaversineMeters(double lat1, double lon1, double lat2, double lon2)`

### 1.2 `security` & `config` Packages
- `SecurityConfig`:
  - Stateless `SessionCreationPolicy.STATELESS`, CSRF disabled (token-based REST API), CORS configuration, `BCryptPasswordEncoder` bean, `AuthenticationManager` bean.
  - Public routes: `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/logout`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`, `/actuator/health`.
  - All other `/api/**` routes require authentication.
- `JwtProperties`: `@ConfigurationProperties(prefix = "app.jwt")` (`secret`, `accessTokenExpirationMs`, `refreshTokenExpirationMs`, `issuer`).
- `JwtTokenProvider`:
  - `generateAccessToken(UserPrincipal principal)`
  - `validateToken(String token)`
  - `extractUserId(String token)` / `extractEmail(String token)`
- `JwtAuthenticationFilter` (`OncePerRequestFilter`): parses `Bearer` header, validates token, populates `SecurityContextHolder`.
- `UserPrincipal` (`UserDetails`): encapsulates `UUID id`, `String email`, `String passwordHash`, `UserRole role`.
- `OpenApiConfig`: configures Bearer JWT security scheme in Swagger UI.

### 1.3 `user` Package
- **Entity:** `User` (`users` table)
  - `UUID id`, `String name`, `String email` (unique, lowercase), `String passwordHash`, `UserRole role` (`USER`, `ADMIN`), `Instant createdAt`, `Instant updatedAt`.
- **Repository:** `UserRepository extends JpaRepository<User, UUID>`
  - `Optional<User> findByEmailIgnoreCase(String email)`
  - `boolean existsByEmailIgnoreCase(String email)`
- **DTOs:** `UserProfileResponse`, `UpdateProfileRequest`.
- **Service:** `UserService`
  - `UserProfileResponse getCurrentUserProfile(UUID userId)`
  - `UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request)`
- **Controller:** `UserController` (`/api/v1/users`)
  - `GET /me`
  - `PUT /me`

### 1.4 `auth` Package
- **Entity:** `RefreshToken` (`refresh_tokens` table)
  - `UUID id`, `User user`, `String tokenHash` (SHA-256 hex, unique), `Instant expiresAt`, `boolean revoked`, `Instant revokedAt`, `Instant createdAt`.
- **Repository:** `RefreshTokenRepository extends JpaRepository<RefreshToken, UUID>`
  - `Optional<RefreshToken> findByTokenHash(String tokenHash)`
  - `void revokeAllByUserId(UUID userId, Instant revokedAt)`
- **DTOs:**
  - `RegisterRequest(name, email, password)`
  - `LoginRequest(email, password)`
  - `RefreshTokenRequest(refreshToken)`
  - `LogoutRequest(refreshToken)`
  - `AuthResponse(accessToken, refreshToken, tokenType, expiresInSeconds, user)`
- **Service:** `AuthService`
  - `register(RegisterRequest)` — normalizes email, validates uniqueness, hashes password via `PasswordEncoder`, saves `User`, issues token pair.
  - `login(LoginRequest)` — authenticates credentials via `AuthenticationManager`, issues token pair.
  - `refresh(RefreshTokenRequest)` — verifies token hash, checks revocation/expiry (if already revoked, revokes user tokens for reuse defense), rotates token pair.
  - `logout(LogoutRequest)` — marks submitted refresh token revoked.
- **Controller:** `AuthController` (`/api/v1/auth`)

### 1.5 `alarm` Package
- **Entity:** `TravelAlarm` (`travel_alarms` table)
  - `UUID id`, `User user`, `String destinationName`, `double destinationLatitude`, `double destinationLongitude`, `int alertRadiusMeters`, `AlarmStatus status` (`ACTIVE`, `INACTIVE`), `Instant createdAt`, `Instant updatedAt`.
- **Repository:** `TravelAlarmRepository extends JpaRepository<TravelAlarm, UUID>`
  - `List<TravelAlarm> findAllByUserIdOrderByCreatedAtDesc(UUID userId)`
  - `Optional<TravelAlarm> findByIdAndUserId(UUID id, UUID userId)`
- **DTOs:**
  - `CreateAlarmRequest(destinationName, destinationLatitude, destinationLongitude, alertRadiusMeters)`
  - `UpdateAlarmRequest(destinationName, destinationLatitude, destinationLongitude, alertRadiusMeters, status)`
  - `AlarmResponse(...)`
- **Service:** `TravelAlarmService`
  - CRUD methods enforcing `userId` ownership.
  - `JourneyResponse startJourney(UUID userId, UUID alarmId)` — validates alarm ownership & `ACTIVE` status, checks no ongoing journey exists for the alarm, delegates creation to `JourneyService`.
- **Controller:** `TravelAlarmController` (`/api/v1/alarms`)

### 1.6 `journey` Package
- **Entity:** `Journey` (`journeys` table)
  - `UUID id`, `TravelAlarm alarm`, `User user`, `JourneyStatus journeyStatus`, `Instant startedAt`, `Instant triggeredAt`, `Instant endedAt`, `Instant createdAt`, `Instant updatedAt`.
- **Journey Status State Machine:**

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> ACTIVE : start()
    ACTIVE --> APPROACHING : firstProximityHit()
    ACTIVE --> PAUSED : pause()
    ACTIVE --> CANCELLED : stop()
    ACTIVE --> FAILED : unrecoverableError()
    APPROACHING --> TRIGGERED : consecutiveHitsConfirmed()
    APPROACHING --> ACTIVE : movedOutsideRadius()
    APPROACHING --> PAUSED : pause()
    APPROACHING --> CANCELLED : stop()
    PAUSED --> ACTIVE : resume()
    PAUSED --> CANCELLED : stop()
    TRIGGERED --> COMPLETED : dismissOrStop()
    COMPLETED --> [*]
    CANCELLED --> [*]
    FAILED --> [*]
```

- **Allowed Transition Table (`JourneyStateMachine`):**
  - `CREATED` $\rightarrow$ `ACTIVE`, `CANCELLED`, `FAILED`
  - `ACTIVE` $\rightarrow$ `APPROACHING`, `TRIGGERED`, `PAUSED`, `CANCELLED`, `FAILED`
  - `APPROACHING` $\rightarrow$ `ACTIVE`, `TRIGGERED`, `PAUSED`, `CANCELLED`, `FAILED`
  - `PAUSED` $\rightarrow$ `ACTIVE`, `CANCELLED`, `FAILED`
  - `TRIGGERED` $\rightarrow$ `COMPLETED`, `TRIGGERED` (idempotent repeat arrival call returns current state without re-triggering)
  - Terminal states (`COMPLETED`, `CANCELLED`, `FAILED`) reject mutations with `InvalidStateTransitionException` (`409`).
- **Controller:** `JourneyController` (`/api/v1/journeys`)
  - `GET /active`
  - `GET /history` (paginated `Pageable`)
  - `POST /{id}/locations`
  - `POST /{id}/arrived`
  - `POST /{id}/stop`

### 1.7 `location` Package
- **Entity:** `LocationEvent` (`location_events` table)
  - `UUID id`, `Journey journey`, `double latitude`, `double longitude`, `double accuracyMeters`, `double distanceToDestinationMeters`, `Instant recordedAt`, `Instant syncedAt`.
- **Service:** `LocationSyncService`
  - Validates journey ownership and non-terminal state.
  - Filters invalid accuracy (`accuracyMeters > maxAccuracyMeters`, e.g. `100.0`) by flagging or ignoring for proximity transition while optionally storing diagnostic sample.
  - Computes server-side Haversine distance (`GeoDistanceUtil.calculateHaversineMeters`) for audit consistency.
  - Updates `journeyStatus` to `APPROACHING` if distance $\le$ `alertRadiusMeters` and journey is `ACTIVE`.
  - Scheduled retention job (`@Scheduled(cron = "0 0 3 * * *")`): deletes `location_events` older than configurable retention window (default 30 days) for completed/cancelled/failed journeys.

### 1.8 `notification` Package
- **Entity:** `NotificationEvent` (`notification_events` table)
  - `UUID id`, `Journey journey`, `User user`, `NotificationType type` (`PROXIMITY_ALARM`, `APPROACHING_ALERT`), `NotificationStatus status` (`TRIGGERED`, `DELIVERED`, `DISMISSED`), `String message`, `Instant triggeredAt`, `Instant dismissedAt`.
- **Service:** `NotificationService`
  - `recordAlarmTriggered(Journey journey, Instant triggeredAt)` — idempotent: creates event only if no `PROXIMITY_ALARM` record exists for `journey.id`.
  - `markDismissed(UUID journeyId, Instant dismissedAt)`.

---

## 2. Mobile Proximity & Offline Sync Algorithm (React Native)

### 2.1 Haversine & Trigger Pipeline
```text
Constants:
  EARTH_RADIUS_M = 6371000
  MAX_ACCURACY_M = 100
  REQUIRED_CONSECUTIVE_HITS = 2

On LocationUpdate(lat, lon, accuracy, timestamp):
  1. If activeJourney == null or activeJourney.status in [TRIGGERED, COMPLETED, CANCELLED]:
       return
  2. If accuracy == null or accuracy <= 0 or accuracy > MAX_ACCURACY_M:
       log("Ignored inaccurate GPS fix")
       return
  3. d = haversineMeters(lat, lon, destLat, destLon)
  4. Enqueue location point to local SQLite buffer (batch size 10 or every 30s when online).
  5. If d <= activeJourney.alertRadiusMeters:
       consecutiveHits += 1
       if consecutiveHits == 1 and activeJourney.status == ACTIVE:
           activeJourney.status = APPROACHING
       if consecutiveHits >= REQUIRED_CONSECUTIVE_HITS and !activeJourney.alarmFired:
           activeJourney.alarmFired = true
           activeJourney.status = TRIGGERED
           activeJourney.triggeredAt = timestamp
           triggerLocalAlarmSoundAndNotification(activeJourney, d)
           enqueueSyncAction(ARRIVED, { journeyId, triggeredAt: timestamp, lat, lon })
     Else:
       consecutiveHits = 0
```

### 2.2 Offline Sync Queue Mechanics
- Stored in local SQLite table `sync_queue(id, journey_id, action_type, payload_json, attempts, next_retry_at, created_at)`.
- Triggered on:
  - Network connectivity transition (`NetInfo` `isConnected === true`).
  - Periodic foreground/background flush timer.
- Exponential backoff: `min(300s, 2^attempts * 5s)`.
- Idempotent server endpoints ensure re-sending `ARRIVED` or `STOP` after a dropped response yields `200 OK` cleanly.

---

## 3. Adaptive GPS Interval Strategy (Battery Optimization)
| Distance to Destination | GPS Polling / Distance Filter |
|---|---|
| $> 10\text{ km}$ | Every 30–60 s or 250 m movement |
| $2\text{ km} - 10\text{ km}$ | Every 15 s or 100 m movement |
| $\le 2\text{ km}$ or `<= 2 * alertRadius` | High-accuracy mode: every 3–5 s or 20 m movement |
