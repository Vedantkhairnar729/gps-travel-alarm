import { describe, expect, it } from 'vitest';
import { calculateHaversineMeters } from './geoDistance';

describe('calculateHaversineMeters', () => {
  it('returns 0 for identical coordinates', () => {
    expect(calculateHaversineMeters(12.9716, 77.5946, 12.9716, 77.5946)).toBe(0);
  });

  it('computes accurate great-circle distance between known points', () => {
    // 0.001 deg latitude is ~111.19 meters
    const distance = calculateHaversineMeters(12.9726, 77.5946, 12.9716, 77.5946);
    expect(distance).toBeGreaterThan(105);
    expect(distance).toBeLessThan(120);
  });

  it('rejects out-of-range coordinates', () => {
    expect(() => calculateHaversineMeters(91, 0, 0, 0)).toThrow();
    expect(() => calculateHaversineMeters(0, -181, 0, 0)).toThrow();
  });
});
