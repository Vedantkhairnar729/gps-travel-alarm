# Sprint Backlog (6-Week Agile Delivery Plan)
# GPS Travel Alarm

**Methodology:** Agile / Scrum (6 Weekly Sprints)  
**Target Duration:** 6 Weeks  

---

## Sprint 1 (Week 1) – Foundation & Authentication
**Sprint Goal:** Establish runnable local PostgreSQL/PostGIS + Spring Boot backend with JWT authentication, user profile management, and React web project baseline.

| Story ID | Task | Status |
|---|---|---|
| S1-01 | Configure `docker-compose.yml` with PostgreSQL + PostGIS and backend service | In Progress |
| S1-02 | Initialize Spring Boot 3.x Maven project (`pom.xml`, profiles, Flyway, Actuator, OpenAPI) | In Progress |
| S1-03 | Implement `common` error envelope, custom exceptions, `GlobalExceptionHandler`, `GeoDistanceUtil` | In Progress |
| S1-04 | Implement `User` entity, Flyway `V1` schema, `UserRepository`, `UserService`, `GET/PUT /users/me` | In Progress |
| S1-05 | Implement Spring Security + JWT provider/filter + `AuthController` (`register`, `login`, `refresh`, `logout`) | In Progress |
| S1-06 | Write JUnit 5 + Mockito & MockMvc security/auth tests | In Progress |
| S1-07 | Initialize React.js web dashboard (`web/`) with routing, auth context, login/register pages | In Progress |

---

## Sprint 2 (Week 2) – Travel Alarm & Journey Lifecycle Backend
**Sprint Goal:** Complete travel alarm CRUD, journey lifecycle state machine, Swagger docs, and web alarm management UI.

| Story ID | Task | Status |
|---|---|---|
| S2-01 | Implement `TravelAlarm` entity, repository, ownership-enforced CRUD (`/api/v1/alarms`) | Planned |
| S2-02 | Implement `Journey` state machine (`CREATED -> ACTIVE -> APPROACHING -> TRIGGERED -> COMPLETED` + `PAUSED/CANCELLED/FAILED`) | Planned |
| S2-03 | Implement `POST /alarms/{id}/start`, `GET /journeys/active`, `POST /journeys/{id}/stop`, `GET /journeys/history` | Planned |
| S2-04 | Integrate map destination selector (Leaflet / OpenStreetMap) in React web dashboard | Planned |

---

## Sprint 3 (Week 3) – Mobile GPS & Proximity Engine
**Sprint Goal:** Initialize React Native mobile app with foreground/background GPS tracking, accuracy filtering, and Haversine proximity detection.

| Story ID | Task | Status |
|---|---|---|
| S3-01 | Initialize React Native project (`mobile/`) with auth & alarm sync | Planned |
| S3-02 | Implement GPS permission flow + foreground/background location service | Planned |
| S3-03 | Implement Haversine distance calculator, accuracy filter (`<= 100m`), consecutive-hit confirmation | Planned |
| S3-04 | Implement adaptive GPS polling intervals for battery optimization | Planned |

---

## Sprint 4 (Week 4) – Notifications, Offline Sync & Integration
**Sprint Goal:** Deliver local alarm audio, actionable notifications, durable SQLite offline sync queue, and end-to-end backend synchronization.

| Story ID | Task | Status |
|---|---|---|
| S4-01 | Implement looping local alarm sound & high-priority OS notification with Dismiss action | Planned |
| S4-02 | Implement SQLite offline sync queue with exponential backoff (`locations`, `arrived`, `stop`) | Planned |
| S4-03 | Implement backend `LocationSyncService`, `NotificationService`, and retention cleanup scheduler | Planned |
| S4-04 | Connect web dashboard journey history & active journey status views | Planned |

---

## Sprint 5 (Week 5) – Testing, Containerization & AWS CI/CD
**Sprint Goal:** Achieve comprehensive automated test coverage (including Testcontainers), Docker production builds, GitHub Actions CI/CD, and AWS deployment setup.

| Story ID | Task | Status |
|---|---|---|
| S5-01 | Add Testcontainers PostgreSQL/PostGIS integration tests for all backend modules | Planned |
| S5-02 | Add React web component/integration tests and mobile proximity engine unit tests | Planned |
| S5-03 | Finalize production Dockerfiles, GitHub Actions CI/CD workflows, and AWS IaC/deployment templates | Planned |

---

## Sprint 6 (Week 6) – QA, GPS Simulation & Release Candidate
**Sprint Goal:** Validate real-device and simulated GPS journeys (online & offline), verify p95 latency < 500 ms, fix defects, and ship v1.0 release candidate.

| Story ID | Task | Status |
|---|---|---|
| S6-01 | Run simulated GPX/mock-location bus & train tests (foreground, locked screen, offline) | Planned |
| S6-02 | Perform load/performance testing and security audit (JWT, ownership, OWASP checks) | Planned |
| S6-03 | Finalize documentation and tag v1.0 release candidate | Planned |
