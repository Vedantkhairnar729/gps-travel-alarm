import NetInfo, { type NetInfoSubscription } from '@react-native-community/netinfo';
import * as SQLite from 'expo-sqlite';
import {
  reportJourneyArrival,
  stopJourney,
  syncJourneyLocations,
} from '../api/journeys';
import {
  flushSyncQueue,
  type SyncActionType,
  type SyncQueueItem,
  type SyncQueueStore,
} from '../engine/syncQueue';
import type { LocationSample } from '../types/models';

const DB_NAME = 'gps_travel_alarm.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let isFlushing = false;
let netInfoUnsubscribe: NetInfoSubscription | null = null;
let flushTimer: ReturnType<typeof setInterval> | null = null;
const countListeners = new Set<(count: number) => void>();

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          journey_id TEXT NOT NULL,
          action_type TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          next_retry_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sync_queue_due
          ON sync_queue (next_retry_at, created_at);
      `);
      return db;
    })();
  }
  return dbPromise;
}

const sqliteStore: SyncQueueStore = {
  async getDueItems(nowMs: number): Promise<SyncQueueItem[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      id: number;
      journey_id: string;
      action_type: SyncActionType;
      payload_json: string;
      attempts: number;
      next_retry_at: number;
      created_at: number;
    }>(
      `SELECT id, journey_id, action_type, payload_json, attempts, next_retry_at, created_at
       FROM sync_queue
       WHERE next_retry_at <= ?
       ORDER BY created_at ASC, id ASC`,
      [nowMs]
    );
    return rows.map((row) => ({
      id: row.id,
      journeyId: row.journey_id,
      actionType: row.action_type,
      payloadJson: row.payload_json,
      attempts: row.attempts,
      nextRetryAt: row.next_retry_at,
      createdAt: row.created_at,
    }));
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [id]);
  },

  async scheduleRetry(id: number, attempts: number, nextRetryAt: number): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      'UPDATE sync_queue SET attempts = ?, next_retry_at = ? WHERE id = ?',
      [attempts, nextRetryAt, id]
    );
  },
};

async function executeSyncItem(item: SyncQueueItem): Promise<void> {
  const payload = JSON.parse(item.payloadJson);

  switch (item.actionType) {
    case 'LOCATIONS': {
      const samples = payload.locations as LocationSample[];
      await syncJourneyLocations(item.journeyId, samples);
      break;
    }
    case 'ARRIVED': {
      await reportJourneyArrival(item.journeyId, payload);
      break;
    }
    case 'STOP': {
      await stopJourney(item.journeyId, Boolean(payload.dismissed));
      break;
    }
  }
}

export async function getPendingQueueCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM sync_queue');
  return row?.cnt ?? 0;
}

async function notifyQueueCount(): Promise<void> {
  const count = await getPendingQueueCount();
  for (const listener of countListeners) {
    listener(count);
  }
}

export function subscribePendingQueueCount(listener: (count: number) => void): () => void {
  countListeners.add(listener);
  getPendingQueueCount()
    .then((count) => listener(count))
    .catch(() => listener(0));
  return () => {
    countListeners.delete(listener);
  };
}

export async function enqueueSyncAction(
  journeyId: string,
  actionType: SyncActionType,
  payload: unknown
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO sync_queue (journey_id, action_type, payload_json, attempts, next_retry_at, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
    [journeyId, actionType, JSON.stringify(payload), now, now]
  );
  await notifyQueueCount();
}

export async function flushPendingSyncQueue(): Promise<void> {
  if (isFlushing) return;
  const netState = await NetInfo.fetch();
  if (!netState.isConnected) return;

  isFlushing = true;
  try {
    await flushSyncQueue(sqliteStore, executeSyncItem);
    await notifyQueueCount();
  } finally {
    isFlushing = false;
  }
}

export function startOfflineSyncWorker(): void {
  if (!netInfoUnsubscribe) {
    netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        flushPendingSyncQueue().catch(() => {});
      }
    });
  }
  if (!flushTimer) {
    flushTimer = setInterval(() => {
      flushPendingSyncQueue().catch(() => {});
    }, 15_000);
  }
  flushPendingSyncQueue().catch(() => {});
}

export function stopOfflineSyncWorker(): void {
  if (netInfoUnsubscribe) {
    netInfoUnsubscribe();
    netInfoUnsubscribe = null;
  }
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}
