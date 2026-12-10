# REST API Documentation
# GPS Travel Alarm

**Base URL:** `/api/v1`  
**Authentication:** Bearer JWT (`Authorization: Bearer <accessToken>`)  
**Content Type:** `application/json`  
**OpenAPI / Swagger UI:** `/swagger-ui.html` (spec at `/v3/api-docs`)

---

## 1. Standard Response Envelopes

### 1.1 Success Envelope (`ApiResponse<T>`)
```json
{
  "success": true,
  "message": "Request processed successfully",
  "data": {},
  "timestamp": "2026-12-10T06:00:00Z"
}
```

### 1.2 Error Envelope (`ErrorResponse`)
```json
{
  "timestamp": "2026-12-10T06:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "code": "VALIDATION_ERROR",
  "message": "Input validation failed",
  "path": "/api/v1/alarms",
  "fieldErrors": {
    "alertRadiusMeters": "must be greater than or equal to 100"
  }
}
```

---

## 2. Authentication Endpoints

### 2.1 Register User
- **Endpoint:** `POST /api/v1/auth/register`
- **Auth Required:** No
- **Request Body:**
```json
{
  "name": "Vedant Khairnar",
  "email": "vedant@example.com",
  "password": "StrongPassword123!"
}
```
- **Responses:**
  - `201 Created`: Returns `AuthResponse` (`accessToken`, `refreshToken`, `tokenType: "Bearer"`, `expiresInSeconds`, `user`).
  - `400 Bad Request`: Invalid email/name/password format.
  - `409 Conflict`: Email already registered.

### 2.2 Login
- **Endpoint:** `POST /api/v1/auth/login`
- **Auth Required:** No
- **Request Body:**
```json
{
  "email": "vedant@example.com",
  "password": "StrongPassword123!"
}
```
- **Responses:**
  - `200 OK`: Returns `AuthResponse`.
  - `401 Unauthorized`: Invalid email or password.

### 2.3 Refresh Token
- **Endpoint:** `POST /api/v1/auth/refresh`
- **Auth Required:** No (uses refresh token)
- **Request Body:**
```json
{
  "refreshToken": "<opaque-refresh-token>"
}
```
- **Responses:**
  - `200 OK`: Rotates refresh token and returns fresh `AuthResponse`.
  - `401 Unauthorized`: Token missing, expired, or revoked.

### 2.4 Logout
- **Endpoint:** `POST /api/v1/auth/logout`
- **Auth Required:** Optional / Refresh token supplied
- **Request Body:**
```json
{
  "refreshToken": "<opaque-refresh-token>"
}
```
- **Responses:**
  - `200 OK`: Revokes the refresh token.

---

## 3. User Management Endpoints

### 3.1 Get Current User Profile
- **Endpoint:** `GET /api/v1/users/me`
- **Auth Required:** Yes (`Bearer JWT`)
- **Responses:**
  - `200 OK`:
```json
{
  "success": true,
  "message": "Profile retrieved",
  "data": {
    "id": "b62f8c7a-6f40-4a34-9b7a-8b2f3f0c8f21",
    "name": "Vedant Khairnar",
    "email": "vedant@example.com",
    "role": "ROLE_USER",
    "createdAt": "2026-12-10T06:00:00Z"
  },
  "timestamp": "2026-12-10T06:00:00Z"
}
```

### 3.2 Update Current User Profile
- **Endpoint:** `PUT /api/v1/users/me`
- **Auth Required:** Yes (`Bearer JWT`)
- **Request Body:**
```json
{
  "name": "Vedant K."
}
```
- **Responses:**
  - `200 OK`: Updated `UserProfileResponse`.

---

## 4. Travel Alarm Endpoints

### 4.1 Create Travel Alarm
- **Endpoint:** `POST /api/v1/alarms`
- **Auth Required:** Yes
- **Request Body:**
```json
{
  "destinationName": "Pune Junction Railway Station",
  "destinationLatitude": 18.5289,
  "destinationLongitude": 73.8744,
  "alertRadiusMeters": 1000
}
```
- **Responses:**
  - `201 Created`: Created `AlarmResponse`.
  - `400 Bad Request`: Coordinates out of range or `alertRadiusMeters` outside `[100, 50000]`.

### 4.2 List User Alarms
- **Endpoint:** `GET /api/v1/alarms`
- **Auth Required:** Yes
- **Responses:** `200 OK` with list of `AlarmResponse` belonging to authenticated user.

### 4.3 Get Single Alarm
- **Endpoint:** `GET /api/v1/alarms/{id}`
- **Auth Required:** Yes
- **Responses:**
  - `200 OK`: `AlarmResponse`
  - `404 Not Found`: Alarm does not exist or belongs to another user.

### 4.4 Update Alarm
- **Endpoint:** `PUT /api/v1/alarms/{id}`
- **Auth Required:** Yes
- **Request Body:**
```json
{
  "destinationName": "Pune Station Gate 1",
  "destinationLatitude": 18.5290,
  "destinationLongitude": 73.8745,
  "alertRadiusMeters": 1500,
  "status": "ACTIVE"
}
```
- **Responses:** `200 OK`, `400 Bad Request`, `404 Not Found`.

### 4.5 Delete Alarm
- **Endpoint:** `DELETE /api/v1/alarms/{id}`
- **Auth Required:** Yes
- **Responses:** `200 OK`, `404 Not Found`.

### 4.6 Start Journey for Alarm
- **Endpoint:** `POST /api/v1/alarms/{id}/start`
- **Auth Required:** Yes
- **Responses:**
  - `201 Created`: `JourneyResponse` with `journeyStatus: "ACTIVE"`.
  - `409 Conflict`: Alarm is `INACTIVE` or already has an active journey.

---

## 5. Journey Management Endpoints

### 5.1 List Active Journeys
- **Endpoint:** `GET /api/v1/journeys/active`
- **Auth Required:** Yes
- **Responses:** `200 OK` returning journeys in `CREATED`, `ACTIVE`, `APPROACHING`, `TRIGGERED`, or `PAUSED` states.

### 5.2 Synchronize Location Batch
- **Endpoint:** `POST /api/v1/journeys/{id}/locations`
- **Auth Required:** Yes
- **Request Body:**
```json
{
  "locations": [
    {
      "latitude": 18.5196,
      "longitude": 73.8553,
      "accuracyMeters": 12.5,
      "recordedAt": "2026-12-10T06:15:00Z"
    }
  ]
}
```
- **Responses:**
  - `200 OK`: Returns sync summary (`acceptedCount`, `filteredInaccurateCount`, `latestDistanceMeters`, `journeyStatus`).
  - `409 Conflict`: Journey already terminated (`COMPLETED`/`CANCELLED`/`FAILED`).

### 5.3 Report Arrival / Triggered Alarm
- **Endpoint:** `POST /api/v1/journeys/{id}/arrived`
- **Auth Required:** Yes
- **Request Body (optional):**
```json
{
  "latitude": 18.5285,
  "longitude": 73.8740,
  "accuracyMeters": 15.0,
  "triggeredAt": "2026-12-10T06:30:00Z"
}
```
- **Behavior:** Idempotent. First call sets `journeyStatus = TRIGGERED`, records `triggeredAt`, and creates a `PROXIMITY_ALARM` record in `notification_events`. Subsequent calls return `200 OK` without duplicating notifications.

### 5.4 Stop / Complete / Cancel Journey
- **Endpoint:** `POST /api/v1/journeys/{id}/stop`
- **Auth Required:** Yes
- **Request Body (optional):**
```json
{
  "dismissed": true
}
```
- **Behavior:** If journey is `TRIGGERED` (or `dismissed=true` after trigger), transitions to `COMPLETED`; otherwise transitions to `CANCELLED`. Sets `endedAt`.

### 5.5 Get Journey History
- **Endpoint:** `GET /api/v1/journeys/history?page=0&size=20`
- **Auth Required:** Yes
- **Responses:** `200 OK` returning paginated `JourneyHistoryResponse` entries ordered by `startedAt` descending.
