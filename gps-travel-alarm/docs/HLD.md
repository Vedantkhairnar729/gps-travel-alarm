# High-Level Design (HLD)
# GPS Travel Alarm

**Version:** 1.0  
**Status:** Phase 2 – Planning Baseline  

---

## 1. Architectural Overview

GPS Travel Alarm uses a **Modular Monolith** backend paired with **two client applications** (React Web Dashboard and Offline-First React Native Mobile App) backed by **PostgreSQL + PostGIS** and deployed on **AWS** using **Docker**.

### Core Architectural Principles
1. **Offline-First Safety on Mobile:** Proximity evaluation, Haversine distance calculation, consecutive-reading confirmation, and alarm triggering execute locally on the mobile device without requiring internet access.
2. **Modular Monolith Backend:** All six backend domains live in one Spring Boot 3.x deployable unit with strict package boundaries, shared security/common infrastructure, and ACID database transactions.
3. **Stateless Horizontal Scalability:** API nodes authenticate via signed JWTs and store zero in-memory session state, allowing seamless scaling behind an AWS ALB.
4. **Defense-in-Depth Security:** Spring Security filter chain, BCrypt password hashing, rotating refresh tokens, Jakarta validation, and user-ownership enforcement at the service layer.

---

## 2. System Context Diagram

```mermaid
flowchart LR
    Passenger["Passenger / Traveller"]
    Mobile["React Native Mobile App\n(Foreground & Background GPS,\nLocal Alarm & Offline Queue)"]
    Web["React.js Web Dashboard\n(Alarms, Map Picker, History)"]
    API["Spring Boot Backend\n(Modular Monolith REST API)"]
    DB[("PostgreSQL + PostGIS\n(RDS / Docker)")]
    OSServices["Device OS Services\n(GNSS, Local Audio,\nPush/Local Notifications)"]
    MapProvider["Map & Geocoding Provider\n(OSM / Map Tiles)"]

    Passenger -->|"Configures alarms & views history"| Web
    Passenger -->|"Starts journeys & receives alerts"| Mobile
    Mobile <-->|"GNSS Fixes & Local Alerts"| OSServices
    Web <-->|"HTTPS REST + JWT"| API
    Mobile <-->|"HTTPS REST + JWT\n(Sync when online)"| API
    Web -.->|"Map tiles & search"| MapProvider
    Mobile -.->|"Map tiles when online"| MapProvider
    API <-->|"JPA / JDBC / Spatial SQL"| DB
```

---

## 3. Container & Component Architecture

```mermaid
flowchart TB
    subgraph Clients
        WebApp["React.js Web SPA\n(Axios, Router, Map UI)"]
        MobileApp["React Native App\n(Background Location Service,\nHaversine Engine, SQLite Sync Queue)"]
    end

    subgraph AWS_or_Docker["Backend Runtime (Docker Container)"]
        ALB["HTTPS / Reverse Proxy / AWS ALB"]
        subgraph SpringBoot["Spring Boot 3.x Modular Monolith (com.gpsalarm)"]
            Security["security + config\n(JWT Filter, CORS, OpenAPI, Actuator)"]
            Common["common\n(GlobalExceptionHandler, ApiResponse, GeoUtils)"]
            Auth["auth Module\n(Register, Login, Refresh, Logout)"]
            User["user Module\n(Profile, Account Ownership)"]
            Alarm["alarm Module\n(TravelAlarm CRUD, Start Journey)"]
            Journey["journey Module\n(Lifecycle State Machine, History)"]
            Location["location Module\n(Batch Sync, Accuracy & Retention)"]
            Notification["notification Module\n(Notification History & Audit)"]
        end
    end

    subgraph DataLayer["Persistence Layer"]
        Postgres[("PostgreSQL 15+ / PostGIS 3.x\n(Flyway Managed Schema)")]
    end

    WebApp -->|HTTPS| ALB
    MobileApp -->|HTTPS| ALB
    ALB --> Security
    Security --> Auth
    Security --> User
    Security --> Alarm
    Security --> Journey
    Security --> Location
    Security --> Notification

    Auth --> User
    Alarm --> Journey
    Journey --> Location
    Journey --> Notification
    Auth & User & Alarm & Journey & Location & Notification --> Common
    Auth & User & Alarm & Journey & Location & Notification --> Postgres
```

---

## 4. Backend Module Responsibilities

| Module (`com.gpsalarm.*`) | Responsibilities | Owned Tables |
|---|---|---|
| `config` | OpenAPI/Swagger, Jackson time/JSON config, CORS, async/scheduling config, PostGIS/JPA settings. | — |
| `security` | `SecurityFilterChain`, `JwtTokenProvider`, `JwtAuthenticationFilter`, `CustomUserDetailsService`, auth entry points. | — |
| `common` | `ApiResponse<T>`, `ErrorResponse`, `GlobalExceptionHandler`, custom domain exceptions, `GeoDistanceUtil` (Haversine). | — |
| `auth` | Registration, login, refresh token rotation, token revocation/logout. | `refresh_tokens` |
| `user` | User entity, profile lookup/update, email uniqueness checks. | `users` |
| `alarm` | Travel alarm CRUD, alert radius validation, starting a journey for an alarm. | `travel_alarms` |
| `journey` | Journey lifecycle (`CREATED -> ACTIVE -> APPROACHING -> TRIGGERED -> COMPLETED` + `PAUSED/CANCELLED/FAILED`), arrival reporting, stop, active & historical queries. | `journeys` |
| `location` | Batched GPS event ingestion, accuracy filtering, spatial coordinate persistence, scheduled retention purge. | `location_events` |
| `notification` | Recording triggered/dismissed notification events linked to journeys for history & auditing. | `notification_events` |

---

## 5. Key Sequence Flows

### 5.1 Authentication & Token Refresh Flow

```mermaid
sequenceDiagram
    actor User
    participant Client as Web / Mobile Client
    participant Auth as AuthController & AuthService
    participant DB as PostgreSQL

    User->>Client: Submit email + password
    Client->>Auth: POST /api/v1/auth/login
    Auth->>DB: Load user by email & verify BCrypt hash
    Auth->>DB: Store hashed RefreshToken (expiry + familyId)
    Auth-->>Client: 200 OK { accessToken (JWT), refreshToken, user }

    Note over Client,Auth: Later, when accessToken expires (401)
    Client->>Auth: POST /api/v1/auth/refresh { refreshToken }
    Auth->>DB: Validate token hash, not expired, not revoked
    Auth->>DB: Revoke old token & persist rotated RefreshToken
    Auth-->>Client: 200 OK { newAccessToken, newRefreshToken }
```

### 5.2 Offline-First Journey & Proximity Trigger Flow

```mermaid
sequenceDiagram
    actor Traveller
    participant Mobile as React Native App
    participant Engine as Local GPS & Haversine Engine
    participant Queue as Local SQLite Sync Queue
    participant API as Spring Boot Backend

    Traveller->>Mobile: Tap "Start Journey" on saved Alarm
    alt Network Available
        Mobile->>API: POST /api/v1/alarms/{id}/start
        API-->>Mobile: 201 Created { journeyId, status: ACTIVE }
    else Network Unavailable
        Mobile->>Queue: Create provisional local journey + enqueue start
    end

    loop Every GPS Fix (Foreground / Background)
        Engine->>Engine: Check accuracy <= 100m
        Engine->>Engine: Compute Haversine d(curr, dest)
        Engine->>Queue: Buffer location sample (if tracking enabled)
        alt d <= alertRadiusMeters for 2 consecutive fixes
            Engine->>Mobile: Transition -> TRIGGERED (idempotent guard)
            Mobile->>Traveller: Play looping alarm sound + OS notification
            Mobile->>Queue: Enqueue arrival event { journeyId, triggeredAt }
        end
    end

    Note over Queue,API: When Connectivity Restores
    Queue->>API: POST /api/v1/journeys/{id}/locations (batched)
    Queue->>API: POST /api/v1/journeys/{id}/arrived (idempotent)
    API-->>Queue: 200 OK (mark synced)
```

---

## 6. Security & Data Protection Design

1. **Password Security:** BCrypt hashing; raw passwords never serialized in logs or DTOs.
2. **JWT Design:** HMAC-SHA256 (HS256/HS512) signed access tokens containing `sub` (user UUID), `email`, `role`, `iat`, `exp` (15 min). Secret key injected via `JWT_SECRET` environment variable ($\ge 256$ bits).
3. **Refresh Token Rotation:** Refresh tokens are stored in `refresh_tokens` as SHA-256 hashes (never plaintext) with revocation timestamps; reuse of a revoked token invalidates the session.
4. **Resource Ownership:** Every service method operating on `alarmId` or `journeyId` queries with `userId` ownership predicates (`findByIdAndUserId` or `findByIdAndAlarmUserId`).
5. **Transport & CORS:** Strict CORS origin allowlist for the Web SPA; HTTPS enforced at load balancer/ingress in production.

---

## 7. Deployment & Infrastructure Architecture

### 7.1 Local Development (Docker Compose)
- `postgres`: `postgis/postgis:16-3.4` with persistent volume, healthcheck (`pg_isready`), and PostGIS enabled.
- `backend`: Spring Boot container built from multi-stage Maven + Temurin JRE Dockerfile, depending on `postgres` healthcheck.
- `web`: React Vite/Nginx dev or production container proxying `/api/v1` to `backend`.

### 7.2 Production AWS Target Architecture
- **Compute:** AWS ECS (Fargate) or EC2 Auto Scaling running the Dockerized Spring Boot backend behind an HTTPS Application Load Balancer (ACM TLS certs).
- **Database:** Amazon RDS for PostgreSQL (Multi-AZ optional) with PostGIS extension enabled, automated daily snapshots, private subnet placement.
- **Web Hosting:** Amazon S3 + CloudFront CDN for React static bundle.
- **Observability:** Spring Boot Actuator (`/actuator/health`, `/actuator/metrics`) + AWS CloudWatch Logs & Alarms + AWS Budgets alerts.
- **CI/CD:** GitHub Actions workflows running Maven tests (`JUnit 5` + `Testcontainers`), frontend build/lint, Docker image build/push (ECR), and deployment.
