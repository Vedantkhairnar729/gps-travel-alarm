# Software Requirements Specification (SRS)
# GPS Travel Alarm

**Version:** 1.0  
**Status:** Phase 2 – Planning Baseline  
**Related PRD:** GPS Travel Alarm PRD v1.0  

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, interface, and behavioral requirements for **GPS Travel Alarm**, a location-based travel alert platform for bus and train passengers. It serves as the authoritative engineering contract for backend, web, mobile, and QA development.

### 1.2 Scope
GPS Travel Alarm enables commuters and long-distance travellers to configure destination-based alarms that monitor real-time geographical coordinates on a mobile device and trigger local audio and push notifications when approaching the destination—even without active internet connectivity.

The system comprises:
1. **Spring Boot Modular Monolith Backend** (Java 17/21, Spring Boot 3.x, Spring Security, JWT, JPA/Hibernate, PostgreSQL + PostGIS).
2. **React.js Web Dashboard** (user auth, alarm management, map destination selection, journey history, profile).
3. **React Native Mobile Application** (foreground/background GPS tracking, Haversine distance evaluation, offline proximity detection, local alarm sound & notifications, offline sync queue).
4. **Infrastructure & DevOps** (Docker, Docker Compose, AWS hosting, GitHub Actions CI/CD, Actuator + CloudWatch).

### 1.3 Definitions, Acronyms, and Abbreviations
| Term | Definition |
|---|---|
| **Alert Radius** | User-configured circular distance threshold (in meters) around a destination at which the alarm triggers. |
| **Approaching State** | Intermediate journey state indicating the user has entered or is nearing the proximity zone and consecutive valid readings are being confirmed. |
| **DTO** | Data Transfer Object used across REST API boundaries. |
| **Haversine Formula** | Great-circle distance calculation between two `(latitude, longitude)` pairs on a spherical Earth ($R \approx 6{,}371\text{ km}$). |
| **JWT** | JSON Web Token used for stateless API authentication. |
| **Offline-First** | Architectural guarantee that GPS tracking, distance computation, and alarm triggering execute locally without requiring backend connectivity. |
| **PostGIS** | Spatial database extender for PostgreSQL supporting geographic types and spatial indexing. |
| **RBAC** | Role-Based Access Control. |

---

## 2. Overall Description

### 2.1 Product Perspective
GPS Travel Alarm replaces unreliable time-based alarms during public transit journeys subject to delays, sleep, and intermittent cellular coverage. The mobile app owns real-time GPS evaluation and alerting, while the backend owns identity, durable alarm definitions, journey audit logs, and cross-device synchronization.

### 2.2 User Classes and Characteristics
| Role | Description | Capabilities |
|---|---|---|
| **Registered User (`ROLE_USER`)** | Primary end user (commuter, student, traveller). | Register, log in, manage profile, CRUD travel alarms, pick destinations on a map, start/stop journeys, receive local alarms/notifications, view journey history. |
| **Administrator (`ROLE_ADMIN`)** *(Future Enhancement)* | Platform operator. | Manage accounts, inspect health/Actuator endpoints, review operational metrics. |

### 2.3 Operating Environment
- **Backend:** Linux container (Docker) running JVM (Java 17/21), connected to PostgreSQL 15+ with PostGIS 3.x.
- **Web Client:** Modern evergreen desktop/mobile browsers (Chrome, Firefox, Safari, Edge) running React SPA.
- **Mobile Client:** Android (API 26+) and iOS (14+) running React Native with native foreground/background location services and local notification/audio permissions.

### 2.4 Design and Implementation Constraints
- Mobile OS background execution limits (Android Doze/battery optimization, iOS background location modes) must be handled with native platform services and clear permission prompts.
- All user-owned resources (`/alarms`, `/journeys`) must enforce strict server-side ownership checks.
- Sensitive GPS coordinate streams must be subject to retention cleanup rather than unbounded permanent storage.
- Initial backend uses a **Modular Monolith** architecture with clean module isolation.

### 2.5 Assumptions and Dependencies
- Users grant location permissions (`ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION` on Android; `Always` / `WhenInUse` on iOS) and notification permissions.
- Device hardware includes a functioning GPS/GNSS receiver.
- Map tile/geocoding provider (e.g., OpenStreetMap/Leaflet on web, native maps on mobile) is available when online for destination search; saved coordinates work offline.

---

## 3. Functional Requirements

### 3.1 Authentication & Profile Management (`auth`, `user`)

| ID | Requirement | Specification & Acceptance Criteria | Priority |
|---|---|---|---|
| **FR-01** | User Registration | `POST /api/v1/auth/register` accepts `name`, `email`, `password`. Email must be valid, normalized (lowercase/trimmed), and unique (`409 Conflict` if duplicate). Password must satisfy complexity rules (min 8 chars). Returns user summary and token pair (or created confirmation + tokens). | Must Have |
| **FR-02** | User Login | `POST /api/v1/auth/login` authenticates `email` + `password`. Returns short-lived JWT access token, opaque/signed refresh token, expiration metadata, and user profile summary. Invalid credentials return `401 Unauthorized` without leaking whether email exists. | Must Have |
| **FR-03** | JWT Request Authentication | Protected endpoints validate `Authorization: Bearer <token>` via Spring Security filter chain, verifying signature, issuer, expiration, and subject user existence/status. | Must Have |
| **FR-04** | Secure Password Hashing | Passwords are never stored or logged in plaintext; hashed using BCrypt (cost factor $\ge 10$). | Must Have |
| **FR-05** | Profile Management | `GET /api/v1/users/me` returns authenticated user's profile (`id`, `name`, `email`, `role`, `createdAt`). Profile update (`PUT /api/v1/users/me`) allows updating display name safely without altering email/role improperly. | Must Have |
| **FR-06** | Token Refresh & Logout | `POST /api/v1/auth/refresh` exchanges a valid, non-revoked, non-expired refresh token for a rotated refresh token and new access token (detecting reuse/revocation). `POST /api/v1/auth/logout` revokes the submitted refresh token(s). | Must Have |

### 3.2 Travel Alarm Management (`alarm`)

| ID | Requirement | Specification & Acceptance Criteria | Priority |
|---|---|---|---|
| **FR-07** | Create Travel Alarm | `POST /api/v1/alarms` creates an alarm with `destinationName`, `destinationLatitude` (`-90..90`), `destinationLongitude` (`-180..180`), and `alertRadiusMeters` (e.g., `100..50000` meters). Initial status is `ACTIVE` (or `ENABLED`). | Must Have |
| **FR-08** | Destination Selection | Users can select destinations via interactive map coordinates or search in Web/Mobile UI, storing precise WGS84 latitude/longitude and human-readable label. | Must Have |
| **FR-09** | Configure Alert Radius | Users configure `alertRadiusMeters` per alarm (with sensible presets such as 500 m, 1 km, 2 km, 5 km and custom validation bounds). | Must Have |
| **FR-10** | Update Travel Alarm | `PUT /api/v1/alarms/{id}` updates destination metadata, coordinates, radius, or enabled status, enforced by resource ownership (`403`/`404` for non-owners). | Must Have |
| **FR-11** | Delete Travel Alarm | `DELETE /api/v1/alarms/{id}` deletes (or safely archives if referenced, or cascades/soft-deletes per policy) an alarm owned by the user. | Must Have |
| **FR-12** | Start Journey from Alarm | `POST /api/v1/alarms/{id}/start` creates and starts a new `Journey` in `ACTIVE` state linked to the alarm. Prevents starting duplicate concurrent active journeys for the same alarm (returns `409 Conflict` if already active). | Must Have |
| **FR-13** | Stop Journey | `POST /api/v1/journeys/{id}/stop` transitions an active/approaching/paused journey to `CANCELLED` (if stopped before arrival) or `COMPLETED` (if dismissed after trigger), recording `endedAt`. | Must Have |
| **FR-14** | Manage Multiple Alarms | Users can store, list (`GET /api/v1/alarms`), toggle, and inspect (`GET /api/v1/alarms/{id}`) multiple saved alarms across routes. | Must Have |

### 3.3 GPS & Location Management (`location`, Mobile Engine)

| ID | Requirement | Specification & Acceptance Criteria | Priority |
|---|---|---|---|
| **FR-15** | Obtain GPS Coordinates | Mobile app acquires latitude, longitude, horizontal accuracy (meters), speed, and timestamp from device GNSS/location APIs. | Must Have |
| **FR-16** | Foreground Location Tracking | While app is open during an active journey, UI displays live distance-to-destination, GPS accuracy indicator, and journey status. | Must Have |
| **FR-17** | Background Location Tracking | Mobile app continues tracking via native foreground service (Android) / background location updates (iOS) when screen is locked or app is backgrounded. | Must Have |
| **FR-18** | Distance Calculation | Distance between current position and destination is computed locally using the Haversine formula (and optionally verified server-side via PostGIS/Haversine). | Must Have |
| **FR-19** | GPS Accuracy Validation | Readings with `accuracyMeters` exceeding the configured max threshold (default `100m`, configurable) or invalid timestamps/coordinates are filtered out and not used to trigger alarms. | Must Have |
| **FR-20** | Temporary Network Interruption Handling | Loss of cellular/Wi-Fi does not interrupt GPS tracking, distance checks, or alarm triggering; unsynced events persist in a local durable queue. | Must Have |
| **FR-21** | Destination Proximity Detection | Proximity triggers only after $N$ consecutive valid readings (default $N = 2$ or $3$) fall within `alertRadiusMeters` to suppress GPS spikes. | Must Have |
| **FR-22** | Journey & Location Synchronization | `POST /api/v1/journeys/{id}/locations` accepts batched location samples (with client timestamps & idempotency support); `POST /api/v1/journeys/{id}/arrived` records arrival/trigger timestamp (`triggeredAt`) when online or upon reconnect. | Must Have |

### 3.4 Notification Management (`notification`)

| ID | Requirement | Specification & Acceptance Criteria | Priority |
|---|---|---|---|
| **FR-23** | Trigger Alarm Sound | Mobile app plays a high-priority, looping local alarm audio alert (respecting alarm volume channel where supported) upon proximity trigger. | Must Have |
| **FR-24** | Display Mobile Notification | Mobile app posts an actionable local notification (with destination name, distance, and Dismiss action) even when locked/backgrounded. | Must Have |
| **FR-25** | Dismiss Alarm | User can dismiss the ringing alarm from the notification action or in-app screen, stopping audio and transitioning journey to `COMPLETED`. | Must Have |
| **FR-26** | Prevent Duplicate Triggering | Once a journey transitions to `TRIGGERED`, local state and server-side idempotent arrival handling prevent re-triggering for the same journey. | Must Have |
| **FR-27** | Notification History | `NOTIFICATION_EVENTS` persists triggered/delivered/dismissed notification records linked to journeys for auditability and history views. | Should Have |

### 3.5 Journey Management (`journey`)

| ID | Requirement | Specification & Acceptance Criteria | Priority |
|---|---|---|---|
| **FR-28** | View Active Journeys | Users can retrieve currently active/approaching/triggered journeys (`GET /api/v1/journeys/active` or filtered list) across web and mobile. | Must Have |
| **FR-29** | Maintain Journey Status | Backend and mobile enforce valid lifecycle transitions across `CREATED`, `ACTIVE`, `APPROACHING`, `TRIGGERED`, `COMPLETED`, `PAUSED`, `CANCELLED`, `FAILED`. | Must Have |
| **FR-30** | View Previous Journeys | `GET /api/v1/journeys/history` returns paginated completed/cancelled/failed journeys ordered newest-first with alarm details and timestamps. | Must Have |
| **FR-31** | Record Start and Completion Times | Every journey records `startedAt`, optional `triggeredAt`, and `endedAt` in UTC (`Instant` / `TIMESTAMPTZ`). | Must Have |

---

## 4. External Interface Requirements

### 4.1 REST API Interface
- Base Path: `/api/v1`
- Format: JSON over HTTPS (`Content-Type: application/json`), UTF-8.
- Standard error envelope with timestamp, HTTP status, machine-readable error code, message, and field validation details.
- OpenAPI 3.0 specification exposed via Swagger UI (`/swagger-ui.html`, `/v3/api-docs`).

### 4.2 Database Interface
- PostgreSQL 15+ with PostGIS extension enabled (`CREATE EXTENSION IF NOT EXISTS postgis;`).
- Schema managed via Flyway migrations (`db/migration/V1__...sql`).

### 4.3 Mobile Hardware & OS Interfaces
- GNSS/GPS receiver via React Native background geolocation library.
- Local audio playback and OS notification channel APIs.
- Local SQLite/AsyncStorage database for offline alarm cache and outbound sync queue.

---

## 5. Non-Functional Requirements

### 5.1 Performance
- **API Latency:** 95th percentile response time $< 500\text{ ms}$ for standard CRUD and auth endpoints under baseline load.
- **Distance Calculation:** O(1) Haversine evaluation per GPS fix ($< 1\text{ ms}$ on device).
- **Database Queries:** Indexed lookups on `users(email)`, `travel_alarms(user_id)`, `journeys(alarm_id, journey_status)`, `location_events(journey_id, recorded_at)`, and `refresh_tokens(token_hash)`.

### 5.2 Security
- Stateless JWT bearer authentication for APIs; short-lived access tokens (e.g., 15 minutes) + rotating refresh tokens (e.g., 7–30 days).
- Strict resource ownership verification: every alarm, journey, and location query scopes by authenticated `userId`.
- HTTPS/TLS in transit for all deployed environments; secrets externalized via environment variables / AWS Secrets Manager.
- Input validation using Jakarta Bean Validation (`@Valid`) on all request DTOs.

### 5.3 Reliability & Offline-First
- Local GPS monitoring and alarm triggering succeed with 0% network availability once journey has started (or from cached alarm data).
- GPS accuracy filtering rejects noisy coordinates; consecutive-hit confirmation prevents false positives.
- Outbound sync queue uses idempotency keys and retry with exponential backoff so reconnect sync never duplicates arrival records.

### 5.4 Scalability & Availability
- Stateless Spring Boot instances allow horizontal scaling behind an AWS Application Load Balancer (ALB).
- Target initial availability: **99.5%** uptime.

### 5.5 Maintainability & Testability
- Clean separation of Controller $\rightarrow$ Service $\rightarrow$ Repository $\rightarrow$ Entity/DTO layers.
- Automated unit tests (JUnit 5 + Mockito) and integration tests (Testcontainers PostgreSQL/PostGIS).

---

## 6. Business Logic & State Machine

### 6.1 Journey Lifecycle States
```
CREATED ──▶ ACTIVE ──▶ APPROACHING ──▶ TRIGGERED ──▶ COMPLETED
              │             │              │
              ├──▶ PAUSED ◀─┘              │
              │       │                    │
              ▼       ▼                    ▼
          CANCELLED / FAILED          COMPLETED
```

### 6.2 Proximity Detection Rule
1. Receive GPS fix $(\phi_1, \lambda_1, \text{accuracy}, t)$.
2. Reject fix if $\text{accuracy} > \text{MAX\_ACCURACY\_METERS}$ (default `100 m`).
3. Compute Haversine distance $d$ to destination $(\phi_2, \lambda_2)$.
4. If $d \le \text{alertRadiusMeters}$:
   - Increment consecutive-hit counter $c \leftarrow c + 1$.
   - If $c = 1$ and state is `ACTIVE`, transition to `APPROACHING`.
   - If $c \ge \text{REQUIRED\_CONSECUTIVE\_HITS}$ (default `2`) and state is not `TRIGGERED`/`COMPLETED`:
     - Transition to `TRIGGERED`.
     - Fire local alarm sound + notification once (idempotent lock).
     - Enqueue/send `POST /api/v1/journeys/{id}/arrived`.
5. Else ($d > \text{alertRadiusMeters}$): reset $c \leftarrow 0$.
