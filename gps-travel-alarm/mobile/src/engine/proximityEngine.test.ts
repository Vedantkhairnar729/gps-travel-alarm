import { describe, expect, it } from 'vitest';
import { evaluateProximityFix, type ProximityJourneyState } from './proximityEngine';

function createInitialState(overrides?: Partial<ProximityJourneyState>): ProximityJourneyState {
  return {
    journeyId: 'journey-1',
    destinationName: 'Majestic Station',
    destinationLatitude: 12.9716,
    destinationLongitude: 77.5946,
    alertRadiusMeters: 500,
    status: 'ACTIVE',
    consecutiveHits: 0,
    alarmFired: false,
    ...overrides,
  };
}

describe('evaluateProximityFix', () => {
  it('ignores inaccurate GPS fixes (> 100m or <= 0m)', () => {
    const state = createInitialState();

    const tooInaccurate = evaluateProximityFix(state, {
      latitude: 12.9716,
      longitude: 77.5946,
      accuracyMeters: 150,
      recordedAt: '2026-12-10T10:00:00Z',
    });
    expect(tooInaccurate.accepted).toBe(false);
    expect(tooInaccurate.reason).toBe('INACCURATE_FIX');

    const invalidZero = evaluateProximityFix(state, {
      latitude: 12.9716,
      longitude: 77.5946,
      accuracyMeters: 0,
      recordedAt: '2026-12-10T10:00:05Z',
    });
    expect(invalidZero.accepted).toBe(false);
    expect(invalidZero.reason).toBe('INACCURATE_FIX');
  });

  it('requires 2 consecutive inside-radius fixes before triggering alarm and prevents duplicate triggers', () => {
    let state = createInitialState();

    // First fix inside radius (~111m <= 500m) -> APPROACHING, not triggered yet
    const hit1 = evaluateProximityFix(state, {
      latitude: 12.9726,
      longitude: 77.5946,
      accuracyMeters: 15,
      recordedAt: '2026-12-10T10:01:00Z',
    });
    expect(hit1.accepted).toBe(true);
    expect(hit1.reason).toBe('APPROACHING');
    expect(hit1.shouldTriggerAlarm).toBe(false);
    expect(hit1.nextState.status).toBe('APPROACHING');
    expect(hit1.nextState.consecutiveHits).toBe(1);
    state = hit1.nextState;

    // Second consecutive fix inside radius -> TRIGGERED!
    const hit2 = evaluateProximityFix(state, {
      latitude: 12.9720,
      longitude: 77.5946,
      accuracyMeters: 10,
      recordedAt: '2026-12-10T10:01:05Z',
    });
    expect(hit2.accepted).toBe(true);
    expect(hit2.reason).toBe('TRIGGERED');
    expect(hit2.shouldTriggerAlarm).toBe(true);
    expect(hit2.nextState.status).toBe('TRIGGERED');
    expect(hit2.nextState.alarmFired).toBe(true);
    state = hit2.nextState;

    // Subsequent fix after trigger is ignored (idempotent guard)
    const afterTrigger = evaluateProximityFix(state, {
      latitude: 12.9716,
      longitude: 77.5946,
      accuracyMeters: 5,
      recordedAt: '2026-12-10T10:01:10Z',
    });
    expect(afterTrigger.accepted).toBe(false);
    expect(afterTrigger.reason).toBe('JOURNEY_INACTIVE');
    expect(afterTrigger.shouldTriggerAlarm).toBe(false);
  });

  it('resets consecutive hits and returns APPROACHING -> ACTIVE when moving outside radius', () => {
    let state = createInitialState();

    const hit1 = evaluateProximityFix(state, {
      latitude: 12.9726,
      longitude: 77.5946,
      accuracyMeters: 12,
      recordedAt: '2026-12-10T10:02:00Z',
    });
    expect(hit1.nextState.status).toBe('APPROACHING');
    expect(hit1.nextState.consecutiveHits).toBe(1);
    state = hit1.nextState;

    // Outside radius (~1112m > 500m)
    const outside = evaluateProximityFix(state, {
      latitude: 12.9816,
      longitude: 77.5946,
      accuracyMeters: 12,
      recordedAt: '2026-12-10T10:02:15Z',
    });
    expect(outside.accepted).toBe(true);
    expect(outside.reason).toBe('OUTSIDE_RADIUS');
    expect(outside.nextState.status).toBe('ACTIVE');
    expect(outside.nextState.consecutiveHits).toBe(0);
  });

  it('ignores fixes when journey is PAUSED', () => {
    const paused = createInitialState({ status: 'PAUSED' });
    const res = evaluateProximityFix(paused, {
      latitude: 12.9716,
      longitude: 77.5946,
      accuracyMeters: 10,
      recordedAt: '2026-12-10T10:03:00Z',
    });
    expect(res.accepted).toBe(false);
    expect(res.reason).toBe('JOURNEY_INACTIVE');
  });
});
