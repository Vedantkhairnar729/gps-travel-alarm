export type SyncActionType = 'LOCATIONS' | 'ARRIVED' | 'STOP';

export interface SyncQueueItem {
  id: number;
  journeyId: string;
  actionType: SyncActionType;
  payloadJson: string;
  attempts: number;
  nextRetryAt: number;
  createdAt: number;
}

export interface SyncQueueStore {
  getDueItems: (nowMs: number) => Promise<SyncQueueItem[]>;
  remove: (id: number) => Promise<void>;
  scheduleRetry: (id: number, attempts: number, nextRetryAt: number) => Promise<void>;
}

export type SyncActionExecutor = (item: SyncQueueItem) => Promise<void>;

export const BASE_BACKOFF_MS = 5_000;
export const MAX_BACKOFF_MS = 300_000;

/**
 * Computes exponential backoff delay: min(300s, 2^attempts * 5s).
 */
export function calculateBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.floor(attempts));
  return Math.min(MAX_BACKOFF_MS, Math.pow(2, safeAttempts) * BASE_BACKOFF_MS);
}

export function isNonRetryableHttpError(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === 400 || status === 404 || status === 409;
}

export async function flushSyncQueue(
  store: SyncQueueStore,
  executor: SyncActionExecutor,
  nowProvider: () => number = () => Date.now()
): Promise<{ processed: number; succeeded: number; dropped: number; rescheduled: number }> {
  const now = nowProvider();
  const dueItems = await store.getDueItems(now);

  let succeeded = 0;
  let dropped = 0;
  let rescheduled = 0;

  for (const item of dueItems) {
    try {
      await executor(item);
      await store.remove(item.id);
      succeeded++;
    } catch (error) {
      if (isNonRetryableHttpError(error)) {
        await store.remove(item.id);
        dropped++;
      } else {
        const nextAttempts = item.attempts + 1;
        const nextRetryAt = nowProvider() + calculateBackoffMs(nextAttempts);
        await store.scheduleRetry(item.id, nextAttempts, nextRetryAt);
        rescheduled++;
      }
    }
  }

  return {
    processed: dueItems.length,
    succeeded,
    dropped,
    rescheduled,
  };
}
