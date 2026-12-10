import { describe, expect, it } from 'vitest';
import { selectAdaptiveGpsConfig } from './adaptiveGps';

describe('selectAdaptiveGpsConfig', () => {
  it('selects battery saver tier beyond 10 km', () => {
    const config = selectAdaptiveGpsConfig(15000, 500);
    expect(config).toEqual({
      tier: 'BATTERY_SAVER',
      timeIntervalMs: 45000,
      distanceIntervalMeters: 250,
    });
  });

  it('selects medium tier between 2 km and 10 km when outside 2x alert radius', () => {
    const config = selectAdaptiveGpsConfig(5000, 500);
    expect(config).toEqual({
      tier: 'MEDIUM',
      timeIntervalMs: 15000,
      distanceIntervalMeters: 100,
    });
  });

  it('selects high accuracy tier within 2 km or 2x alert radius', () => {
    expect(selectAdaptiveGpsConfig(1800, 500).tier).toBe('HIGH_ACCURACY');
    expect(selectAdaptiveGpsConfig(3500, 2000).tier).toBe('HIGH_ACCURACY');
  });
});
