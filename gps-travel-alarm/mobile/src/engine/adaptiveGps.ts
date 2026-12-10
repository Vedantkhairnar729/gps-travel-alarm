export type GpsPollingTier = 'HIGH_ACCURACY' | 'MEDIUM' | 'BATTERY_SAVER';

export interface AdaptiveGpsConfig {
  tier: GpsPollingTier;
  timeIntervalMs: number;
  distanceIntervalMeters: number;
}

/**
 * Selects adaptive GPS polling intervals based on remaining distance to destination
 * and configured alert radius, balancing arrival precision with battery usage.
 */
export function selectAdaptiveGpsConfig(
  distanceMeters: number,
  alertRadiusMeters: number
): AdaptiveGpsConfig {
  const highAccuracyThreshold = Math.max(2000, 2 * alertRadiusMeters);

  if (distanceMeters <= highAccuracyThreshold) {
    return {
      tier: 'HIGH_ACCURACY',
      timeIntervalMs: 4000,
      distanceIntervalMeters: 20,
    };
  }

  if (distanceMeters <= 10000) {
    return {
      tier: 'MEDIUM',
      timeIntervalMs: 15000,
      distanceIntervalMeters: 100,
    };
  }

  return {
    tier: 'BATTERY_SAVER',
    timeIntervalMs: 45000,
    distanceIntervalMeters: 250,
  };
}
