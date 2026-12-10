# Entity-Relationship (ER) Diagram & Database Schema
# GPS Travel Alarm

**Version:** 1.0  
**Status:** Phase 2 – Planning Baseline  
**Database Engine:** PostgreSQL 15+ with PostGIS 3.x  

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ TRAVEL_ALARMS : "owns"
    USERS ||--o{ JOURNEYS : "runs"
    USERS ||--o{ NOTIFICATION_EVENTS : "receives"
    TRAVEL_ALARMS ||--o{ JOURNEYS : "initiates"
    JOURNEYS ||--o{ LOCATION_EVENTS : "records"
    JOURNEYS ||--o{ NOTIFICATION_EVENTS : "triggers"

    USERS {
        uuid user_id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        timestamptz created_at
        timestamptz updated_at
    }

    REFRESH_TOKENS {
        uuid token_id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        boolean revoked
        timestamptz revoked_at
        timestamptz created_at
    }

    TRAVEL_ALARMS {
        uuid alarm_id PK
        uuid user_id FK
        varchar destination_name
        double destination_latitude
        double destination_longitude
        geography destination_point "PostGIS Point(4326)"
        integer alert_radius_meters
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }

    JOURNEYS {
        uuid journey_id PK
        uuid alarm_id FK
        uuid user_id FK
        varchar journey_status
        timestamptz started_at
        timestamptz triggered_at
        timestamptz ended_at
        timestamptz created_at
        timestamptz updated_at
    }

    LOCATION_EVENTS {
        uuid event_id PK
        uuid journey_id FK
        double latitude
        double longitude
        double accuracy_meters
        double distance_to_destination_meters
        timestamptz recorded_at
        timestamptz synced_at
    }

    NOTIFICATION_EVENTS {
        uuid notification_id PK
        uuid journey_id FK
        uuid user_id FK
        varchar notification_type
        varchar notification_status
        varchar message
        timestamptz triggered_at
        timestamptz dismissed_at
    }
```

---

## 2. Table Specifications & Constraints

### 2.1 `users`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `user_id` | `UUID` | `PRIMARY KEY` | Generated UUIDv4 |
| `name` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | Normalized lowercase |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | BCrypt hash |
| `role` | `VARCHAR(30)` | `NOT NULL DEFAULT 'ROLE_USER'` | `ROLE_USER`, `ROLE_ADMIN` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | UTC timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | UTC timestamp |

**Indexes:**
- `idx_users_email` (unique index on `LOWER(email)`).

### 2.2 `refresh_tokens`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `token_id` | `UUID` | `PRIMARY KEY` | |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | |
| `token_hash` | `VARCHAR(128)` | `NOT NULL, UNIQUE` | SHA-256 hex digest |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Token expiration |
| `revoked` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Revocation flag |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**Indexes:**
- `idx_refresh_tokens_user_id` on `(user_id)`
- `idx_refresh_tokens_token_hash` (unique) on `(token_hash)`

### 2.3 `travel_alarms`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `alarm_id` | `UUID` | `PRIMARY KEY` | |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Owner |
| `destination_name` | `VARCHAR(200)` | `NOT NULL` | Human-readable stop/station |
| `destination_latitude` | `DOUBLE PRECISION` | `NOT NULL CHECK (destination_latitude BETWEEN -90 AND 90)` | WGS84 latitude |
| `destination_longitude` | `DOUBLE PRECISION` | `NOT NULL CHECK (destination_longitude BETWEEN -180 AND 180)` | WGS84 longitude |
| `destination_point` | `GEOGRAPHY(Point, 4326)` | `NULL` | Populated for PostGIS queries |
| `alert_radius_meters` | `INTEGER` | `NOT NULL CHECK (alert_radius_meters BETWEEN 100 AND 50000)` | Trigger radius |
| `status` | `VARCHAR(30)` | `NOT NULL DEFAULT 'ACTIVE'` | `ACTIVE`, `INACTIVE` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**Indexes:**
- `idx_travel_alarms_user_id` on `(user_id, created_at DESC)`
- `idx_travel_alarms_geo` (`GIST` index) on `(destination_point)`

### 2.4 `journeys`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `journey_id` | `UUID` | `PRIMARY KEY` | |
| `alarm_id` | `UUID` | `NOT NULL REFERENCES travel_alarms(alarm_id) ON DELETE CASCADE` | Source alarm |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | Denormalized for fast ownership checks |
| `journey_status` | `VARCHAR(30)` | `NOT NULL` | `CREATED`, `ACTIVE`, `APPROACHING`, `TRIGGERED`, `PAUSED`, `COMPLETED`, `CANCELLED`, `FAILED` |
| `started_at` | `TIMESTAMPTZ` | `NULL` | |
| `triggered_at` | `TIMESTAMPTZ` | `NULL` | Set once on first arrival trigger |
| `ended_at` | `TIMESTAMPTZ` | `NULL` | Completion/stop time |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**Indexes:**
- `idx_journeys_user_status` on `(user_id, journey_status)`
- `idx_journeys_alarm_id` on `(alarm_id)`
- `idx_journeys_history` on `(user_id, created_at DESC)`

### 2.5 `location_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `event_id` | `UUID` | `PRIMARY KEY` | |
| `journey_id` | `UUID` | `NOT NULL REFERENCES journeys(journey_id) ON DELETE CASCADE` | |
| `latitude` | `DOUBLE PRECISION` | `NOT NULL CHECK (latitude BETWEEN -90 AND 90)` | |
| `longitude` | `DOUBLE PRECISION` | `NOT NULL CHECK (longitude BETWEEN -180 AND 180)` | |
| `accuracy_meters` | `DOUBLE PRECISION` | `NOT NULL CHECK (accuracy_meters >= 0)` | Horizontal accuracy |
| `distance_to_destination_meters` | `DOUBLE PRECISION` | `NULL` | Calculated distance |
| `recorded_at` | `TIMESTAMPTZ` | `NOT NULL` | Device capture timestamp |
| `synced_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Server ingest timestamp |

**Indexes:**
- `idx_location_events_journey_recorded` on `(journey_id, recorded_at DESC)`

### 2.6 `notification_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `notification_id` | `UUID` | `PRIMARY KEY` | |
| `journey_id` | `UUID` | `NOT NULL REFERENCES journeys(journey_id) ON DELETE CASCADE` | |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(user_id) ON DELETE CASCADE` | |
| `notification_type` | `VARCHAR(40)` | `NOT NULL` | `PROXIMITY_ALARM`, `APPROACHING_ALERT` |
| `notification_status` | `VARCHAR(30)` | `NOT NULL` | `TRIGGERED`, `DELIVERED`, `DISMISSED` |
| `message` | `VARCHAR(500)` | `NOT NULL` | Notification text |
| `triggered_at` | `TIMESTAMPTZ` | `NOT NULL` | |
| `dismissed_at` | `TIMESTAMPTZ` | `NULL` | |

**Indexes:**
- `idx_notification_events_journey` on `(journey_id)`
- `idx_notification_events_user` on `(user_id, triggered_at DESC)`

---

## 3. Data Retention & Privacy Policy
- Raw `location_events` for journeys in terminal states (`COMPLETED`, `CANCELLED`, `FAILED`) older than **30 days** are purged automatically by a scheduled backend maintenance job.
- `journeys` and `notification_events` summaries remain intact for user travel history without retaining granular breadcrumb coordinates indefinitely.
