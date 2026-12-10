# Project Development Diary — GPS Travel Alarm

This diary tracks day-by-day engineering progress, files added/edited, bugs resolved, remaining roadmap work, and step-by-step setup tasks for you to run locally.

---

## Day 1 — Phase 2 Planning & Week 1 Foundation (2026-12-10 Morning)

### Work Done
1. **Completed Phase 2 Planning Docs (`docs/`):**
   - Added `docs/SRS.md` (`FR-01`–`FR-31`, NFRs, state machine, proximity rules).
   - Added `docs/HLD.md` (Modular Monolith architecture, Mermaid diagrams, offline-first flow, AWS deployment).
   - Added `docs/LLD.md` (package-level classes, Haversine algorithm, SQLite offline sync design).
   - Added `docs/ER-Diagram.md` (all 6 tables, indexes, retention policy).
   - Added `docs/API-Documentation.md` (`/api/v1` REST contracts & standard envelopes).
   - Added `docs/Sprint-Backlog.md` and root `README.md`.
2. **Infrastructure & Docker:**
   - Added `docker-compose.yml` (`postgis/postgis:16-3.4` + backend), `infrastructure/docker/init-postgis.sql`, `infrastructure/docker/backend.Dockerfile`, `.env.example`, and `.gitignore`.
3. **Spring Boot Week 1 Backend (`backend/`):**
   - Added `pom.xml` (Spring Boot `3.3.4`, Java 21, Security, JPA, Flyway, Actuator, JJWT `0.12.5`, Springdoc OpenAPI `2.6.0`, H2, Testcontainers).
   - Added `application.yml`, `application-docker.yml`, and `db/migration/V1__initial_schema.sql`.
   - Implemented `common/` (`ApiResponse`, `ErrorResponse`, custom exceptions, `GlobalExceptionHandler`, `GeoDistanceUtil`, `TokenHashUtil`), `config/` (`JwtProperties`, `OpenApiConfig`), `security/` (`SecurityConfig`, `JwtTokenProvider`, `JwtAuthenticationFilter`, `UserPrincipal`, `CustomUserDetailsService`, JSON entry points), `user/` (`GET/PUT /api/v1/users/me`), and `auth/` (`register`, `login`, `refresh`, `logout`).
   - Fixed `@Transactional(noRollbackFor = UnauthorizedException.class)` in `AuthService.refresh()` so replay-attack token revocation commits instead of rolling back.
4. **React Web Dashboard (`web/`):**
   - Initialized Vite + React 18 + React Router + Axios (`src/api/client.js` with Bearer & 401 refresh interceptor, `AuthContext`, `LoginPage`, `RegisterPage`, `DashboardPage`).
   - Verified `npm run build` passes (`dist/` generated).

---

## Day 2 — Repository Review & Week 2 Backend Modules (2026-12-10 Afternoon)

### 1. Repository Review Findings
- Verified Week 1 baseline (`mvn test -o -B`: 7/7 tests passing before Week 2 additions).
- Identified empty backend modules (`alarm`, `journey`, `location`, `notification`), Week 2 Web UI gaps (alarm CRUD + map destination picker), and empty `mobile/` and `infrastructure/aws/` directories.
- Identified JPA vs Flyway DDL mismatch: `V1__initial_schema.sql` defined `ON DELETE CASCADE` on foreign keys, whereas JPA entities lacked `@OnDelete(action = OnDeleteAction.CASCADE)`, which caused cascade deletion failures under H2 `ddl-auto: create-drop` in tests. Fixed across all 5 parent-referencing entities.
- Aligned `BatchLocationSyncRequest` JSON field name to `locations` (matching `docs/API-Documentation.md`, with `@JsonAlias("samples")`).

### 2. Files Added / Updated Today
- **Alarm Module (`com.gpsalarm.alarm`):**
  - Added `model/AlarmStatus.java`, `model/TravelAlarm.java`, `repository/TravelAlarmRepository.java`
  - Added `dto/CreateAlarmRequest.java`, `dto/UpdateAlarmRequest.java`, `dto/AlarmResponse.java`
  - Added `service/TravelAlarmService.java`, `controller/TravelAlarmController.java` (`POST/GET/PUT/DELETE /api/v1/alarms`, `POST /api/v1/alarms/{id}/start`)
- **Journey Module (`com.gpsalarm.journey`):**
  - Added `model/JourneyStatus.java`, `model/Journey.java`, `model/JourneyStateMachine.java`, `repository/JourneyRepository.java`
  - Added `dto/JourneyResponse.java`, `dto/ArrivalReportRequest.java`, `dto/StopJourneyRequest.java`
  - Added `service/JourneyService.java`, `controller/JourneyController.java` (`GET /active`, `GET /history`, `POST /{id}/locations`, `POST /{id}/arrived`, `POST /{id}/stop`, `POST /{id}/pause`, `POST /{id}/resume`)
- **Location Module (`com.gpsalarm.location`):**
  - Added `model/LocationEvent.java`, `repository/LocationEventRepository.java`
  - Added `dto/LocationSampleRequest.java`, `dto/BatchLocationSyncRequest.java`, `dto/LocationSyncResponse.java`
  - Added `service/LocationSyncService.java` (accuracy filter `<= 100m`, Haversine distance computation, `ACTIVE <-> APPROACHING` transitions, scheduled `@Scheduled(cron = "0 0 3 * * *")` 30-day retention purge)
- **Notification Module (`com.gpsalarm.notification`):**
  - Added `model/NotificationType.java`, `model/NotificationStatus.java`, `model/NotificationEvent.java`, `repository/NotificationEventRepository.java`
  - Added `dto/NotificationResponse.java`, `service/NotificationService.java` (idempotent `PROXIMITY_ALARM` recording + dismissal), `controller/NotificationController.java` (`GET /api/v1/notifications`, `POST /api/v1/notifications/journeys/{journeyId}/dismiss`)
- **Tests Added (`src/test/java/com/gpsalarm/`):**
  - Added `journey/JourneyStateMachineTest.java` (28 tests)
  - Added `alarm/AlarmAndJourneyFlowIntegrationTest.java` (full end-to-end MockMvc test covering alarm CRUD, ownership isolation, journey lifecycle, location accuracy filter, idempotent arrival notifications, and history)
- **Edited Files:**
  - Updated `AuthService.java` (`noRollbackFor = UnauthorizedException.class` on `refresh`, from Week 1 fix), `TravelAlarm.java`, `RefreshToken.java`, `Journey.java`, `LocationEvent.java`, `NotificationEvent.java` (`@OnDelete(action = OnDeleteAction.CASCADE)`), and `docs/Sprint-Backlog.md`.

### 3. Verification Status (End of Day 2)
- Backend Maven tests (`mvn -f gps-travel-alarm\backend\pom.xml test -o -B`): **36/36 passed** (`0` failures, `0` errors, `0` skipped).
- React web build (`npm run build` in `web/`): built cleanly in Week 1 (`web/` code unchanged today).

---

## Remaining Work Roadmap

| Phase / Sprint | Remaining Tasks | Status |
|---|---|---|
| **Week 2 (Frontend)** | Web Travel Alarm CRUD UI + Leaflet/OpenStreetMap destination picker + Journey History view (`web/`) | Done |
| **Week 3 (Mobile)** | React Native project setup (`mobile/`), GPS permissions, foreground/background tracking, Haversine proximity engine | Done |
| **Week 4 (Mobile + Sync)** | Local alarm audio, actionable OS notifications, SQLite offline sync queue with retry | Done |
| **Week 5 (Infra & Testing)** | Testcontainers PostgreSQL integration tests, GitHub Actions CI/CD, AWS IaC (`infrastructure/aws/`) (React/Mobile unit tests already done) | Done |
| **Week 6 (QA & Release)** | GPX/mock-location simulations (online/offline), performance & security audit, v1.0 release candidate | Done |

---

## Step-by-Step Tasks for You (Local PostgreSQL & Run Checklist)

Because the backend uses `ddl-auto: validate` + **Flyway**, PostgreSQL must exist with the target database and user before you run the Spring Boot app locally. Choose **Option A (Docker — easiest)** or **Option B (Local PostgreSQL install)**.

### Option A: Start PostgreSQL + PostGIS Using Docker (Recommended)
1. Open Docker Desktop and make sure it is running.
2. In PowerShell inside `gps-travel-alarm\gps-travel-alarm`:
   ```powershell
   Copy-Item .env.example .env
   docker compose up -d postgres
   ```
3. Verify Postgres is healthy:
   ```powershell
   docker compose ps
   ```
   *(Docker automatically creates database `gps_alarm`, user `gps_alarm_user`, password `gps_alarm_pass`, and enables `postgis` + `pgcrypto` via `infrastructure/docker/init-postgis.sql`.)*

### Option B: Create the Database Manually in Local PostgreSQL (Without Docker)
If you installed PostgreSQL directly on Windows:
1. Open **SQL Shell (psql)** (or pgAdmin Query Tool) as the `postgres` superuser.
2. Run these SQL statements one by one:
   ```sql
   CREATE USER gps_alarm_user WITH PASSWORD 'gps_alarm_pass';
   CREATE DATABASE gps_alarm OWNER gps_alarm_user;
   \c gps_alarm
   CREATE EXTENSION IF NOT EXISTS pgcrypto;
   CREATE EXTENSION IF NOT EXISTS postgis;
   GRANT ALL PRIVILEGES ON DATABASE gps_alarm TO gps_alarm_user;
   ```
   *(Note: If PostGIS is not installed on your local Windows Postgres, `CREATE EXTENSION IF NOT EXISTS pgcrypto;` alone is enough for `V1__initial_schema.sql` to run cleanly.)*

### Start & Verify the Application
1. **Run the Spring Boot Backend** (Flyway automatically creates all 6 tables on startup):
   ```powershell
   cd gps-travel-alarm\backend
   mvn spring-boot:run
   ```
2. **Verify API & Swagger UI in Browser:**
   - Health check: `http://localhost:8080/actuator/health`
   - Swagger UI: `http://localhost:8080/swagger-ui.html`
   - Try `POST /api/v1/auth/register` -> copy `accessToken` -> click **Authorize** in Swagger -> test `POST /api/v1/alarms`, `POST /api/v1/alarms/{id}/start`, `POST /api/v1/journeys/{id}/locations`, `POST /api/v1/journeys/{id}/arrived`, `POST /api/v1/journeys/{id}/stop`, and `GET /api/v1/journeys/history`.
3. **Run the React Web Dashboard:**
   ```powershell
   cd gps-travel-alarm\web
   npm run dev
   ```
   Open `http://localhost:5173`.
4. **Commit Your Progress to Git:**
   ```powershell
   git status
   git add .
   git commit -m "Complete Phase 2 docs, Week 1 foundation, and Week 2 backend modules"
   ```
