import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { listAlarms, startAlarmJourney } from '../api/alarms';
import { getActiveJourneys, pauseJourney, resumeJourney, stopJourney } from '../api/journeys';
import { useAuth } from '../context/AuthContext';
import type { ProximityJourneyState } from '../engine/proximityEngine';
import { stopProximityAlert, subscribeToNotificationDismiss } from '../services/alertService';
import {
  requestLocationAndAlertPermissions,
  startJourneyTracking,
  stopJourneyTracking,
  subscribeTrackingState,
} from '../services/locationService';
import {
  enqueueSyncAction,
  flushPendingSyncQueue,
  startOfflineSyncWorker,
  stopOfflineSyncWorker,
  subscribePendingQueueCount,
} from '../services/offlineSyncService';
import type { Journey, TravelAlarm } from '../types/models';

export default function AlarmsScreen() {
  const { user, logout } = useAuth();
  const [alarms, setAlarms] = useState<TravelAlarm[]>([]);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [trackingState, setTrackingState] = useState<ProximityJourneyState | null>(null);
  const [latestDistance, setLatestDistance] = useState<number | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [alarmsList, ongoing] = await Promise.all([listAlarms(), getActiveJourneys()]);
      setAlarms(alarmsList);
      setActiveJourney(ongoing[0] || null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to load alarms from backend.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const stopAndSyncJourney = useCallback(
    async (journeyId: string, dismissed: boolean) => {
      await stopProximityAlert();
      await stopJourneyTracking();
      try {
        await stopJourney(journeyId, dismissed);
      } catch {
        await enqueueSyncAction(journeyId, 'STOP', { dismissed });
        flushPendingSyncQueue().catch(() => {});
      }
      setActiveJourney(null);
      setLatestDistance(null);
      await loadData();
    },
    [loadData]
  );

  useEffect(() => {
    loadData();
    startOfflineSyncWorker();

    const unsubTracking = subscribeTrackingState((state, distance) => {
      setTrackingState(state);
      if (distance != null) {
        setLatestDistance(distance);
      }
    });
    const unsubQueue = subscribePendingQueueCount(setPendingSyncCount);
    const unsubDismiss = subscribeToNotificationDismiss(async (journeyId) => {
      const targetId = journeyId || activeJourney?.id;
      if (targetId) {
        await stopAndSyncJourney(targetId, true);
      } else {
        await stopProximityAlert();
      }
    });

    return () => {
      unsubTracking();
      unsubQueue();
      unsubDismiss();
      stopOfflineSyncWorker();
    };
  }, [loadData, activeJourney?.id, stopAndSyncJourney]);

  const handleStartJourney = async (alarm: TravelAlarm) => {
    setError('');
    const perms = await requestLocationAndAlertPermissions();
    if (!perms.foregroundGranted) {
      setError('Location permission is required to start GPS travel tracking.');
      return;
    }

    try {
      const journey = await startAlarmJourney(alarm.id);
      setActiveJourney(journey);
      await startJourneyTracking(journey);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not start journey.');
    }
  };

  const handlePauseOrResume = async () => {
    if (!activeJourney) return;
    setError('');
    try {
      const updated =
        activeJourney.journeyStatus === 'PAUSED'
          ? await resumeJourney(activeJourney.id)
          : await pauseJourney(activeJourney.id);
      setActiveJourney(updated);
      if (updated.journeyStatus === 'PAUSED') {
        await stopJourneyTracking();
      } else {
        await startJourneyTracking(updated);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not update journey status.');
    }
  };

  const handleStopJourney = async () => {
    if (!activeJourney) return;
    setError('');
    const wasTriggered =
      activeJourney.journeyStatus === 'TRIGGERED' || trackingState?.status === 'TRIGGERED';
    await stopAndSyncJourney(activeJourney.id, wasTriggered);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>GPS Travel Alarm</Text>
          <Text style={styles.headerSub}>
            {user?.email}
            {pendingSyncCount > 0 ? ` • ${pendingSyncCount} offline sync queued` : ''}
          </Text>
        </View>
        <TouchableOpacity style={styles.outlineBtn} onPress={logout}>
          <Text style={styles.outlineBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {Boolean(error) && <Text style={styles.errorBox}>{error}</Text>}

      {activeJourney && (
        <View style={styles.activeCard}>
          <Text style={styles.badge}>ONGOING JOURNEY</Text>
          <Text style={styles.activeTitle}>{activeJourney.destinationName}</Text>
          <Text style={styles.meta}>
            Status: {trackingState?.status || activeJourney.journeyStatus} • Radius:{' '}
            {activeJourney.alertRadiusMeters} m
          </Text>
          {latestDistance != null && (
            <Text style={styles.distanceText}>
              Remaining distance: {Math.round(latestDistance)} m
            </Text>
          )}
          <View style={styles.rowActions}>
            <TouchableOpacity style={styles.outlineBtn} onPress={handlePauseOrResume}>
              <Text style={styles.outlineBtnText}>
                {activeJourney.journeyStatus === 'PAUSED' ? 'Resume' : 'Pause'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.dangerBtn} onPress={handleStopJourney}>
              <Text style={styles.dangerBtnText}>
                {trackingState?.status === 'TRIGGERED' ? 'Dismiss Alarm' : 'Stop Journey'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color="#38bdf8" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={alarms}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                flushPendingSyncQueue().catch(() => {});
                loadData();
              }}
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No saved alarms yet. Create alarms in the Web Dashboard and pull down to sync.
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.alarmCard}>
              <View style={styles.alarmInfo}>
                <Text style={styles.alarmName}>{item.destinationName}</Text>
                <Text style={styles.meta}>
                  {item.destinationLatitude.toFixed(4)}, {item.destinationLongitude.toFixed(4)} •{' '}
                  {item.alertRadiusMeters} m
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.startBtn,
                  (item.status !== 'ACTIVE' || Boolean(activeJourney)) && styles.disabledBtn,
                ]}
                disabled={item.status !== 'ACTIVE' || Boolean(activeJourney)}
                onPress={() => handleStartJourney(item)}
              >
                <Text style={styles.startBtnText}>Start</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b1120',
    paddingTop: 52,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 22,
    fontWeight: '700',
  },
  headerSub: {
    color: '#94a3b8',
    fontSize: 13,
  },
  errorBox: {
    backgroundColor: 'rgba(248, 113, 113, 0.16)',
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderWidth: 1,
    color: '#fecaca',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  activeCard: {
    backgroundColor: '#111827',
    borderColor: '#38bdf8',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  badge: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  activeTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
  },
  distanceText: {
    color: '#34d399',
    fontWeight: '600',
    marginTop: 6,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  alarmCard: {
    backgroundColor: '#111827',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  alarmInfo: {
    flex: 1,
    marginRight: 10,
  },
  alarmName: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  meta: {
    color: '#94a3b8',
    fontSize: 13,
  },
  startBtn: {
    backgroundColor: '#38bdf8',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  startBtnText: {
    color: '#082f49',
    fontWeight: '700',
  },
  outlineBtn: {
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineBtnText: {
    color: '#f8fafc',
    fontWeight: '600',
  },
  dangerBtn: {
    backgroundColor: 'rgba(248, 113, 113, 0.16)',
    borderColor: 'rgba(248, 113, 113, 0.5)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dangerBtnText: {
    color: '#fecaca',
    fontWeight: '600',
  },
  emptyText: {
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 32,
  },
});
