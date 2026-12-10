import { selectAdaptiveGpsConfig, type AdaptiveGpsConfig } from './adaptiveGps';
import { calculateHaversineMeters } from './geoDistance';
import type { JourneyStatus } from '../types/models';

export const MAX_ACCURACY_METERS = 100;
export const REQUIRED_CONSECUTIVE_HITS = 2;

export interface ProximityJourneyState {
  journeyId: string;
  destinationName: string;
  destinationLatitude: number;
  destinationLongitude: number;
  alertRadiusMeters: number;
  status: JourneyStatus;
  consecutiveHits: number;
  alarmFired: boolean;
  triggeredAt?: string;
}

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null | undefined;
  recordedAt: string;
}

export interface ProximityEvaluationResult {
  accepted: boolean;
  reason:
    | 'JOURNEY_INACTIVE'
    | 'INACCURATE_FIX'
    | 'OUTSIDE_RADIUS'
    | 'APPROACHING'
    | 'TRIGGERED';
  distanceMeters: number | null;
  nextState: ProximityJourneyState;
  shouldTriggerAlarm: boolean;
  adaptiveConfig: AdaptiveGpsConfig | null;
}

const NON_EVALUABLE_STATUSES: ReadonlySet<JourneyStatus> = new Set([
  'PAUSED',
  'TRIGGERED',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
]);

export function evaluateProximityFix(
  state: ProximityJourneyState,
  fix: GpsFix,
  options?: { maxAccuracyMeters?: number; requiredConsecutiveHits?: number }
): ProximityEvaluationResult {
  const maxAccuracy = options?.maxAccuracyMeters ?? MAX_ACCURACY_METERS;
  const requiredHits = options?.requiredConsecutiveHits ?? REQUIRED_CONSECUTIVE_HITS;

  if (NON_EVALUABLE_STATUSES.has(state.status) || state.alarmFired) {
    return {
      accepted: false,
      reason: 'JOURNEY_INACTIVE',
      distanceMeters: null,
      nextState: state,
      shouldTriggerAlarm: false,
      adaptiveConfig: null,
    };
  }

  if (
    fix.accuracyMeters == null ||
    !Number.isFinite(fix.accuracyMeters) ||
    fix.accuracyMeters <= 0 ||
    fix.accuracyMeters > maxAccuracy
  ) {
    return {
      accepted: false,
      reason: 'INACCURATE_FIX',
      distanceMeters: null,
      nextState: state,
      shouldTriggerAlarm: false,
      adaptiveConfig: null,
    };
  }

  const distanceMeters = calculateHaversineMeters(
    fix.latitude,
    fix.longitude,
    state.destinationLatitude,
    state.destinationLongitude
  );

  const adaptiveConfig = selectAdaptiveGpsConfig(distanceMeters, state.alertRadiusMeters);

  if (distanceMeters <= state.alertRadiusMeters) {
    const nextHits = state.consecutiveHits + 1;

    if (nextHits >= requiredHits) {
      return {
        accepted: true,
        reason: 'TRIGGERED',
        distanceMeters,
        nextState: {
          ...state,
          status: 'TRIGGERED',
          consecutiveHits: nextHits,
          alarmFired: true,
          triggeredAt: fix.recordedAt,
        },
        shouldTriggerAlarm: true,
        adaptiveConfig,
      };
    }

    return {
      accepted: true,
      reason: 'APPROACHING',
      distanceMeters,
      nextState: {
        ...state,
        status: state.status === 'ACTIVE' ? 'APPROACHING' : state.status,
        consecutiveHits: nextHits,
      },
      shouldTriggerAlarm: false,
      adaptiveConfig,
    };
  }

  return {
    accepted: true,
    reason: 'OUTSIDE_RADIUS',
    distanceMeters,
    nextState: {
      ...state,
      status: state.status === 'APPROACHING' ? 'ACTIVE' : state.status,
      consecutiveHits: 0,
    },
    shouldTriggerAlarm: false,
    adaptiveConfig,
  };
}
