import { describe, expect, it, vi } from 'vitest';
import {
  evaluateProximityFix,
  type GpsFix,
  type ProximityJourneyState,
} from './proximityEngine';
import {
  flushSyncQueue,
  type SyncQueueItem,
  type SyncQueueStore,
} from './syncQueue';

function createInMemoryQueueStore() {
  let nextId = 1;
  const rows: SyncQueueItem[] = [];

  const store: SyncQueueStore = {
    async getDueItems(nowMs: number) {
      return rows
        .filter((r) => r.nextRetryAt <= nowMs)
        .sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
    },
    async remove(id: number) {
      const idx = rows.findIndex((r) => r.id === id);
      if (idx >= 0) rows.splice(idx, 1);
    },
    async scheduleRetry(id: number, attempts: number, nextRetryAt: number) {
      const target = rows.find((r) => r.id === id);
      if (target) {
        target.attempts = attempts;
        target.nextRetryAt = nextRetryAt;
      }
    },
  };

  return {
    store,
    rows,
    enqueue(
      journeyId: string,
      actionType: SyncQueueItem['actionType'],
      payload: unknown,
      nowMs: number
    ) {
      rows.push({
        id: nextId++,
        journeyId,
        actionType,
        payloadJson: JSON.stringify(payload),
        attempts: 0,
        nextRetryAt: nowMs,
        createdAt: nowMs,
      });
    },
  };
}

describe('Simulated GPX Bus/Train Journey (Foreground, Locked-Screen & Offline)', () => {
  it('progresses through adaptive polling tiers, filters tunnel GPS spikes, confirms 2 hits, and flushes offline queue on reconnect', async () => {
    const destination = { lat: 12.9716, lng: 77.5946, radius: 500 };
    let state: ProximityJourneyState = {
      journeyId: 'transit-journey-101',
      destinationName: 'Majestic Bus Terminal',
      destinationLatitude: destination.lat,
      destinationLongitude: destination.lng,
      alertRadiusMeters: destination.radius,
      status: 'ACTIVE',
      consecutiveHits: 0,
      alarmFired: false,
    };

    // Simulated GPX waypoints approaching Bengaluru Majestic from ~15 km north
    const waypoints: Array<{ fix: GpsFix; expectedTier?: string; note: string }> = [
      {
        note: '15.4 km away - battery saver polling',
        expectedTier: 'BATTERY_SAVER',
        fix: { latitude: 13.1100, longitude: 77.5946, accuracyMeters: 18, recordedAt: '2026-12-10T08:00:00Z' },
      },
      {
        note: '5.4 km away - medium polling',
        expectedTier: 'MEDIUM',
        fix: { latitude: 13.0200, longitude: 77.5946, accuracyMeters: 14, recordedAt: '2026-12-10T08:10:00Z' },
      },
      {
        note: 'Tunnel GPS spike (accuracy 240m) - must be ignored',
        fix: { latitude: 12.9718, longitude: 77.5946, accuracyMeters: 240, recordedAt: '2026-12-10T08:15:00Z' },
      },
      {
        note: '1.1 km away - high accuracy polling',
        expectedTier: 'HIGH_ACCURACY',
        fix: { latitude: 12.9816, longitude: 77.5946, accuracyMeters: 12, recordedAt: '2026-12-10T08:18:00Z' },
      },
      {
        note: 'First inside-radius fix (~330m) - transitions to APPROACHING without firing',
        expectedTier: 'HIGH_ACCURACY',
        fix: { latitude: 12.9746, longitude: 77.5946, accuracyMeters: 10, recordedAt: '2026-12-10T08:20:00Z' },
      },
      {
        note: 'Brief signal drift outside (~667m) - resets consecutiveHits back to ACTIVE',
        expectedTier: 'HIGH_ACCURACY',
        fix: { latitude: 12.9776, longitude: 77.5946, accuracyMeters: 15, recordedAt: '2026-12-10T08:20:20Z' },
      },
      {
        note: 'Re-enter radius (~222m) - hit 1 -> APPROACHING',
        expectedTier: 'HIGH_ACCURACY',
        fix: { latitude: 12.9736, longitude: 77.5946, accuracyMeters: 9, recordedAt: '2026-12-10T08:21:00Z' },
      },
      {
        note: 'Second consecutive hit inside radius (~111m) -> TRIGGERED!',
        expectedTier: 'HIGH_ACCURACY',
        fix: { latitude: 12.9726, longitude: 77.5946, accuracyMeters: 8, recordedAt: '2026-12-10T08:21:05Z' },
      },
    ];

    const queue = createInMemoryQueueStore();
    const observedTiers: string[] = [];
    let alarmTriggerCount = 0;
    let simTime = 1_000_000;

    for (const step of waypoints) {
      simTime += 5000;
      const result = evaluateProximityFix(state, step.fix);

      if (step.note.includes('Tunnel')) {
        expect(result.accepted).toBe(false);
        expect(result.reason).toBe('INACCURATE_FIX');
        continue;
      }

      expect(result.accepted).toBe(true);
      if (step.expectedTier) {
        expect(result.adaptiveConfig?.tier).toBe(step.expectedTier);
        observedTiers.push(result.adaptiveConfig!.tier);
      }

      queue.enqueue(state.journeyId, 'LOCATIONS', { locations: [step.fix] }, simTime);

      if (result.shouldTriggerAlarm) {
        alarmTriggerCount++;
        queue.enqueue(
          state.journeyId,
          'ARRIVED',
          {
            latitude: step.fix.latitude,
            longitude: step.fix.longitude,
            accuracyMeters: step.fix.accuracyMeters,
            triggeredAt: step.fix.recordedAt,
          },
          simTime + 1
        );
      }
      state = result.nextState;
    }

    expect(observedTiers).toEqual([
      'BATTERY_SAVER',
      'MEDIUM',
      'HIGH_ACCURACY',
      'HIGH_ACCURACY',
      'HIGH_ACCURACY',
      'HIGH_ACCURACY',
      'HIGH_ACCURACY',
    ]);
    expect(alarmTriggerCount).toBe(1);
    expect(state.status).toBe('TRIGGERED');
    expect(queue.rows).toHaveLength(8); // 7 valid fixes + 1 ARRIVED event queued offline

    // Simulate first flush attempt while tunnel/cell network fails once, then reconnects
    let online = false;
    const syncedActions: string[] = [];
    const executor = vi.fn(async (item: SyncQueueItem) => {
      if (!online) {
        throw new Error('Offline');
      }
      syncedActions.push(item.actionType);
    });

    const offlineAttempt = await flushSyncQueue(queue.store, executor, () => simTime + 100);
    expect(offlineAttempt.rescheduled).toBe(8);
    expect(queue.rows).toHaveLength(8);

    // Reconnect after exponential backoff (10s for attempts=1)
    online = true;
    const reconnectFlush = await flushSyncQueue(queue.store, executor, () => simTime + 20_000);
    expect(reconnectFlush).toEqual({
      processed: 8,
      succeeded: 8,
      dropped: 0,
      rescheduled: 0,
    });
    expect(queue.rows).toHaveLength(0);
    expect(syncedActions.filter((a) => a === 'ARRIVED')).toHaveLength(1);
  });
});
