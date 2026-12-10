import { describe, expect, it, vi } from 'vitest';
import {
  calculateBackoffMs,
  flushSyncQueue,
  MAX_BACKOFF_MS,
  type SyncQueueItem,
  type SyncQueueStore,
} from './syncQueue';

function makeItem(overrides?: Partial<SyncQueueItem>): SyncQueueItem {
  return {
    id: 1,
    journeyId: 'journey-1',
    actionType: 'ARRIVED',
    payloadJson: JSON.stringify({ triggeredAt: '2026-12-10T10:00:00Z' }),
    attempts: 0,
    nextRetryAt: 1000,
    createdAt: 1000,
    ...overrides,
  };
}

describe('calculateBackoffMs', () => {
  it('computes exponential backoff capped at 300 seconds', () => {
    expect(calculateBackoffMs(0)).toBe(5_000);
    expect(calculateBackoffMs(1)).toBe(10_000);
    expect(calculateBackoffMs(2)).toBe(20_000);
    expect(calculateBackoffMs(3)).toBe(40_000);
    expect(calculateBackoffMs(6)).toBe(MAX_BACKOFF_MS);
    expect(calculateBackoffMs(10)).toBe(MAX_BACKOFF_MS);
  });
});

describe('flushSyncQueue', () => {
  it('removes items when execution succeeds', async () => {
    const items = [makeItem({ id: 1 }), makeItem({ id: 2, actionType: 'STOP' })];
    const store: SyncQueueStore = {
      getDueItems: vi.fn().mockResolvedValue(items),
      remove: vi.fn().mockResolvedValue(undefined),
      scheduleRetry: vi.fn().mockResolvedValue(undefined),
    };
    const executor = vi.fn().mockResolvedValue(undefined);

    const summary = await flushSyncQueue(store, executor, () => 2000);

    expect(summary).toEqual({
      processed: 2,
      succeeded: 2,
      dropped: 0,
      rescheduled: 0,
    });
    expect(store.remove).toHaveBeenCalledTimes(2);
    expect(store.scheduleRetry).not.toHaveBeenCalled();
  });

  it('reschedules with exponential backoff on transient network or 5xx errors', async () => {
    const item = makeItem({ id: 7, attempts: 1 });
    const store: SyncQueueStore = {
      getDueItems: vi.fn().mockResolvedValue([item]),
      remove: vi.fn().mockResolvedValue(undefined),
      scheduleRetry: vi.fn().mockResolvedValue(undefined),
    };
    const executor = vi.fn().mockRejectedValue(new Error('Network Error'));

    const now = 50_000;
    const summary = await flushSyncQueue(store, executor, () => now);

    expect(summary).toEqual({
      processed: 1,
      succeeded: 0,
      dropped: 0,
      rescheduled: 1,
    });
    expect(store.remove).not.toHaveBeenCalled();
    expect(store.scheduleRetry).toHaveBeenCalledWith(7, 2, now + 20_000);
  });

  it('drops non-retryable 404 or 409 responses so queue does not stall', async () => {
    const item = makeItem({ id: 9 });
    const store: SyncQueueStore = {
      getDueItems: vi.fn().mockResolvedValue([item]),
      remove: vi.fn().mockResolvedValue(undefined),
      scheduleRetry: vi.fn().mockResolvedValue(undefined),
    };
    const executor = vi.fn().mockRejectedValue({ response: { status: 409 } });

    const summary = await flushSyncQueue(store, executor, () => 10_000);

    expect(summary).toEqual({
      processed: 1,
      succeeded: 0,
      dropped: 1,
      rescheduled: 0,
    });
    expect(store.remove).toHaveBeenCalledWith(9);
    expect(store.scheduleRetry).not.toHaveBeenCalled();
  });
});
