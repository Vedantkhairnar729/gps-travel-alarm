import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { GpsPollingTier } from '../engine/adaptiveGps';
import {
  evaluateProximityFix,
  type ProximityEvaluationResult,
  type ProximityJourneyState,
} from '../engine/proximityEngine';
import type { Journey, LocationSample } from '../types/models';
import { fireProximityAlert, requestNotificationPermission } from './alertService';
import { enqueueSyncAction, flushPendingSyncQueue } from './offlineSyncService';

export const BACKGROUND_LOCATION_TASK = 'GPS_TRAVEL_ALARM_BACKGROUND_LOCATION';

export interface PermissionCheckResult {
  foregroundGranted: boolean;
  backgroundGranted: boolean;
  notificationsGranted: boolean;
}

type StateListener = (state: ProximityJourneyState | null, latestDistance: number | null) => void;

let activeJourneyState: ProximityJourneyState | null = null;
let currentPollingTier: GpsPollingTier | null = null;
let pendingSamples: LocationSample[] = [];
const listeners = new Set<StateListener>();

function notifyListeners(latestDistance: number | null): void {
  for (const listener of listeners) {
    listener(activeJourneyState, latestDistance);
  }
}

export function subscribeTrackingState(listener: StateListener): () => void {
  listeners.add(listener);
  listener(activeJourneyState, null);
  return () => {
    listeners.delete(listener);
  };
}

export async function requestLocationAndAlertPermissions(): Promise<PermissionCheckResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  const foregroundGranted = fg.status === 'granted';

  let backgroundGranted = false;
  if (foregroundGranted) {
    const bg = await Location.requestBackgroundPermissionsAsync();
    backgroundGranted = bg.status === 'granted';
  }

  const notificationsGranted = await requestNotificationPermission();
  return {
    foregroundGranted,
    backgroundGranted,
    notificationsGranted,
  };
}

async function persistBufferedLocationsToQueue(journeyId: string): Promise<void> {
  if (pendingSamples.length === 0) return;

  const batch = [...pendingSamples];
  pendingSamples = [];
  await enqueueSyncAction(journeyId, 'LOCATIONS', { locations: batch });
  flushPendingSyncQueue().catch(() => {});
}

async function applyAdaptivePollingIfNeeded(result: ProximityEvaluationResult): Promise<void> {
  if (!result.adaptiveConfig || result.adaptiveConfig.tier === currentPollingTier) {
    return;
  }
  currentPollingTier = result.adaptiveConfig.tier;

  const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (!isRunning) return;

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy:
      result.adaptiveConfig.tier === 'HIGH_ACCURACY'
        ? Location.Accuracy.BestForNavigation
        : Location.Accuracy.Balanced,
    timeInterval: result.adaptiveConfig.timeIntervalMs,
    distanceInterval: result.adaptiveConfig.distanceIntervalMeters,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: 'GPS Travel Alarm Active',
      notificationBody: activeJourneyState
        ? `Tracking distance to ${activeJourneyState.destinationName}`
        : 'Monitoring journey proximity',
    },
  });
}

async function processIncomingLocations(locations: Location.LocationObject[]): Promise<void> {
  if (!activeJourneyState) return;

  for (const loc of locations) {
    if (!activeJourneyState) break;

    const recordedAt = new Date(loc.timestamp || Date.now()).toISOString();
    const result = evaluateProximityFix(activeJourneyState, {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracyMeters: loc.coords.accuracy,
      recordedAt,
    });

    if (!result.accepted) {
      continue;
    }

    activeJourneyState = result.nextState;
    pendingSamples.push({
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracyMeters: loc.coords.accuracy ?? 0,
      recordedAt,
    });
    notifyListeners(result.distanceMeters);

    if (result.shouldTriggerAlarm && result.distanceMeters != null) {
      await fireProximityAlert(
        activeJourneyState.journeyId,
        activeJourneyState.destinationName,
        result.distanceMeters
      );
      await persistBufferedLocationsToQueue(activeJourneyState.journeyId);
      await enqueueSyncAction(activeJourneyState.journeyId, 'ARRIVED', {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracyMeters: loc.coords.accuracy ?? undefined,
        triggeredAt: recordedAt,
      });
      flushPendingSyncQueue().catch(() => {});
    } else {
      await applyAdaptivePollingIfNeeded(result);
    }

    if (pendingSamples.length >= 5) {
      await persistBufferedLocationsToQueue(activeJourneyState.journeyId);
    }
  }
}

if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) {
      return;
    }
    const { locations } = data as { locations?: Location.LocationObject[] };
    if (locations?.length) {
      await processIncomingLocations(locations);
    }
  });
}

export async function startJourneyTracking(journey: Journey): Promise<void> {
  activeJourneyState = {
    journeyId: journey.id,
    destinationName: journey.destinationName,
    destinationLatitude: journey.destinationLatitude,
    destinationLongitude: journey.destinationLongitude,
    alertRadiusMeters: journey.alertRadiusMeters,
    status: journey.journeyStatus,
    consecutiveHits: 0,
    alarmFired: journey.journeyStatus === 'TRIGGERED',
    triggeredAt: journey.triggeredAt,
  };
  currentPollingTier = 'HIGH_ACCURACY';
  pendingSamples = [];
  notifyListeners(null);

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 5000,
    distanceInterval: 20,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: 'GPS Travel Alarm Active',
      notificationBody: `Monitoring arrival at ${journey.destinationName}`,
    },
  });
}

export async function stopJourneyTracking(): Promise<void> {
  if (activeJourneyState) {
    await persistBufferedLocationsToQueue(activeJourneyState.journeyId);
  }
  const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (started) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
  activeJourneyState = null;
  currentPollingTier = null;
  pendingSamples = [];
  notifyListeners(null);
}
