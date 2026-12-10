export type AlarmStatus = 'ACTIVE' | 'INACTIVE';

export type JourneyStatus =
  | 'CREATED'
  | 'ACTIVE'
  | 'APPROACHING'
  | 'TRIGGERED'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface TravelAlarm {
  id: string;
  destinationName: string;
  destinationLatitude: number;
  destinationLongitude: number;
  alertRadiusMeters: number;
  status: AlarmStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Journey {
  id: string;
  alarmId: string;
  destinationName: string;
  destinationLatitude: number;
  destinationLongitude: number;
  alertRadiusMeters: number;
  journeyStatus: JourneyStatus;
  startedAt?: string;
  triggeredAt?: string;
  endedAt?: string;
  createdAt?: string;
}

export interface LocationSample {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  recordedAt: string;
}

export interface LocationSyncResult {
  journeyId: string;
  acceptedCount: number;
  filteredInaccurateCount: number;
  latestDistanceMeters: number | null;
  journeyStatus: JourneyStatus;
}
