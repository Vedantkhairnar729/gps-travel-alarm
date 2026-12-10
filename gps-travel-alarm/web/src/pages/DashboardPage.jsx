import { useCallback, useEffect, useState } from 'react';
import {
  createAlarm,
  deleteAlarm,
  listAlarms,
  startAlarmJourney,
  updateAlarm,
} from '../api/alarms';
import apiClient from '../api/client';
import {
  getActiveJourneys,
  getJourneyHistory,
  pauseJourney,
  resumeJourney,
  stopJourney,
} from '../api/journeys';
import { dismissJourneyNotifications, listNotifications } from '../api/notifications';
import AlarmForm from '../components/AlarmForm';
import AlarmList from '../components/AlarmList';
import JourneyMonitor from '../components/JourneyMonitor';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user, logout, refreshUser } = useAuth();

  const [activeTab, setActiveTab] = useState('alarms');
  const [alarms, setAlarms] = useState([]);
  const [activeJourneys, setActiveJourneys] = useState([]);
  const [historyPage, setHistoryPage] = useState(null);
  const [historyPageIndex, setHistoryPageIndex] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [editingAlarm, setEditingAlarm] = useState(null);

  const [loadingData, setLoadingData] = useState(true);
  const [busyAlarmId, setBusyAlarmId] = useState(null);
  const [busyJourneyId, setBusyJourneyId] = useState(null);
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');

  // Profile state
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');

  useEffect(() => {
    setNameInput(user?.name || '');
  }, [user?.name]);

  const loadDashboardData = useCallback(async (page = historyPageIndex) => {
    setLoadingData(true);
    try {
      const [alarmsData, activeData, historyData, notificationsData] = await Promise.all([
        listAlarms(),
        getActiveJourneys(),
        getJourneyHistory(page, 10),
        listNotifications(),
      ]);
      setAlarms(alarmsData || []);
      setActiveJourneys(activeData || []);
      setHistoryPage(historyData || { content: [], number: 0, totalPages: 0, totalElements: 0 });
      setNotifications(notificationsData || []);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, [historyPageIndex]);

  useEffect(() => {
    loadDashboardData(historyPageIndex);
  }, [loadDashboardData, historyPageIndex]);

  const clearBanners = () => {
    setBannerError('');
    setBannerSuccess('');
  };

  const handleSaveAlarm = async (payload, alarmId) => {
    clearBanners();
    if (alarmId) {
      await updateAlarm(alarmId, payload);
      setEditingAlarm(null);
      setBannerSuccess(`Updated alarm "${payload.destinationName}".`);
    } else {
      await createAlarm(payload);
      setBannerSuccess(`Created alarm "${payload.destinationName}".`);
    }
    await loadDashboardData(historyPageIndex);
  };

  const handleStartJourney = async (alarmId) => {
    clearBanners();
    setBusyAlarmId(alarmId);
    try {
      const journey = await startAlarmJourney(alarmId);
      setBannerSuccess(`Journey started for "${journey.destinationName}".`);
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not start journey.');
    } finally {
      setBusyAlarmId(null);
    }
  };

  const handleToggleAlarmStatus = async (alarm) => {
    clearBanners();
    setBusyAlarmId(alarm.id);
    try {
      const nextStatus = alarm.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await updateAlarm(alarm.id, {
        destinationName: alarm.destinationName,
        destinationLatitude: alarm.destinationLatitude,
        destinationLongitude: alarm.destinationLongitude,
        alertRadiusMeters: alarm.alertRadiusMeters,
        status: nextStatus,
      });
      setBannerSuccess(`Alarm "${alarm.destinationName}" marked ${nextStatus}.`);
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not update alarm status.');
    } finally {
      setBusyAlarmId(null);
    }
  };

  const handleDeleteAlarm = async (alarmId) => {
    clearBanners();
    setBusyAlarmId(alarmId);
    try {
      await deleteAlarm(alarmId);
      if (editingAlarm?.id === alarmId) {
        setEditingAlarm(null);
      }
      setBannerSuccess('Travel alarm deleted.');
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not delete travel alarm.');
    } finally {
      setBusyAlarmId(null);
    }
  };

  const handlePauseJourney = async (journeyId) => {
    clearBanners();
    setBusyJourneyId(journeyId);
    try {
      await pauseJourney(journeyId);
      setBannerSuccess('Journey paused.');
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not pause journey.');
    } finally {
      setBusyJourneyId(null);
    }
  };

  const handleResumeJourney = async (journeyId) => {
    clearBanners();
    setBusyJourneyId(journeyId);
    try {
      await resumeJourney(journeyId);
      setBannerSuccess('Journey resumed.');
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not resume journey.');
    } finally {
      setBusyJourneyId(null);
    }
  };

  const handleStopJourney = async (journeyId, dismissed) => {
    clearBanners();
    setBusyJourneyId(journeyId);
    try {
      await stopJourney(journeyId, dismissed);
      setBannerSuccess(dismissed ? 'Alarm dismissed and journey completed.' : 'Journey cancelled.');
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not stop journey.');
    } finally {
      setBusyJourneyId(null);
    }
  };

  const handleDismissNotifications = async (journeyId) => {
    clearBanners();
    setBusyJourneyId(journeyId);
    try {
      await dismissJourneyNotifications(journeyId);
      setBannerSuccess('Notifications dismissed.');
      await loadDashboardData(historyPageIndex);
    } catch (err) {
      setBannerError(err.response?.data?.message || 'Could not dismiss notifications.');
    } finally {
      setBusyJourneyId(null);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage('');
    try {
      await apiClient.put('/users/me', { name: nameInput });
      await refreshUser();
      setProfileMessage('Profile updated.');
    } catch (err) {
      setProfileMessage(err.response?.data?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div>
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand" style={{ marginBottom: 0 }}>
            GPS Travel Alarm <span className="badge">Web Dashboard</span>
          </div>
          <nav className="nav-tabs" aria-label="Dashboard sections">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'alarms' ? 'nav-tab-active' : ''}`}
              onClick={() => setActiveTab('alarms')}
            >
              Alarms &amp; Map ({alarms.length})
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'journeys' ? 'nav-tab-active' : ''}`}
              onClick={() => setActiveTab('journeys')}
            >
              Journeys &amp; History ({activeJourneys.length} active)
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'profile' ? 'nav-tab-active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              Profile
            </button>
          </nav>
        </div>

        <div className="topbar-right">
          <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{user?.email}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={logout}>
            Sign Out
          </button>
        </div>
      </header>

      <main className="dashboard-shell">
        {bannerError && (
          <div className="alert-error" role="alert">
            {bannerError}
          </div>
        )}
        {bannerSuccess && (
          <div className="alert-success" role="status">
            {bannerSuccess}
          </div>
        )}

        {activeTab === 'alarms' && (
          <div className="journey-stack">
            <AlarmForm
              initialAlarm={editingAlarm}
              onSubmit={handleSaveAlarm}
              onCancelEdit={() => setEditingAlarm(null)}
            />
            <AlarmList
              alarms={alarms}
              activeJourneys={activeJourneys}
              loading={loadingData}
              busyAlarmId={busyAlarmId}
              onStartJourney={handleStartJourney}
              onEditAlarm={(alarm) => setEditingAlarm(alarm)}
              onToggleStatus={handleToggleAlarmStatus}
              onDeleteAlarm={handleDeleteAlarm}
            />
          </div>
        )}

        {activeTab === 'journeys' && (
          <JourneyMonitor
            activeJourneys={activeJourneys}
            historyPage={historyPage}
            notifications={notifications}
            loading={loadingData}
            busyJourneyId={busyJourneyId}
            onPauseJourney={handlePauseJourney}
            onResumeJourney={handleResumeJourney}
            onStopJourney={handleStopJourney}
            onDismissNotifications={handleDismissNotifications}
            onHistoryPageChange={(nextPage) => setHistoryPageIndex(nextPage)}
          />
        )}

        {activeTab === 'profile' && (
          <section className="card" style={{ maxWidth: '520px' }}>
            <h2 style={{ marginTop: 0 }}>Account Profile</h2>
            <p className="subtitle">
              Manage your display name for your GPS Travel Alarm account ({user?.email}).
            </p>
            <form onSubmit={handleProfileSave}>
              <div className="form-group">
                <label htmlFor="profile-name">Display Name</label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Update Profile'}
              </button>
              {profileMessage && (
                <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--success)' }}>
                  {profileMessage}
                </p>
              )}
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
