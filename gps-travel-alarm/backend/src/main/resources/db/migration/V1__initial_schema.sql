-- Initial PostgreSQL schema for GPS Travel Alarm
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'ROLE_USER',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_users_email_lower ON users (LOWER(email));

CREATE TABLE refresh_tokens (
    token_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);

CREATE TABLE travel_alarms (
    alarm_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    destination_name VARCHAR(200) NOT NULL,
    destination_latitude DOUBLE PRECISION NOT NULL CHECK (destination_latitude BETWEEN -90 AND 90),
    destination_longitude DOUBLE PRECISION NOT NULL CHECK (destination_longitude BETWEEN -180 AND 180),
    alert_radius_meters INTEGER NOT NULL CHECK (alert_radius_meters BETWEEN 100 AND 50000),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_travel_alarms_user_created ON travel_alarms (user_id, created_at DESC);

CREATE TABLE journeys (
    journey_id UUID PRIMARY KEY,
    alarm_id UUID NOT NULL REFERENCES travel_alarms(alarm_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    journey_status VARCHAR(30) NOT NULL,
    started_at TIMESTAMPTZ,
    triggered_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_journeys_user_status ON journeys (user_id, journey_status);
CREATE INDEX idx_journeys_alarm_id ON journeys (alarm_id);
CREATE INDEX idx_journeys_user_created ON journeys (user_id, created_at DESC);

CREATE TABLE location_events (
    event_id UUID PRIMARY KEY,
    journey_id UUID NOT NULL REFERENCES journeys(journey_id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    accuracy_meters DOUBLE PRECISION NOT NULL CHECK (accuracy_meters >= 0),
    distance_to_destination_meters DOUBLE PRECISION,
    recorded_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_location_events_journey_recorded ON location_events (journey_id, recorded_at DESC);

CREATE TABLE notification_events (
    notification_id UUID PRIMARY KEY,
    journey_id UUID NOT NULL REFERENCES journeys(journey_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    notification_type VARCHAR(40) NOT NULL,
    notification_status VARCHAR(30) NOT NULL,
    message VARCHAR(500) NOT NULL,
    triggered_at TIMESTAMPTZ NOT NULL,
    dismissed_at TIMESTAMPTZ
);

CREATE INDEX idx_notification_events_journey ON notification_events (journey_id);
CREATE INDEX idx_notification_events_user_triggered ON notification_events (user_id, triggered_at DESC);
