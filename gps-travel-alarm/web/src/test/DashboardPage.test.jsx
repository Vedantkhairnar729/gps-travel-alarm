import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '../pages/DashboardPage';

const mockAlarmsApi = vi.hoisted(() => ({
  listAlarms: vi.fn(),
  createAlarm: vi.fn(),
  updateAlarm: vi.fn(),
  deleteAlarm: vi.fn(),
  startAlarmJourney: vi.fn(),
}));

const mockJourneysApi = vi.hoisted(() => ({
  getActiveJourneys: vi.fn(),
  getJourneyHistory: vi.fn(),
  pauseJourney: vi.fn(),
  resumeJourney: vi.fn(),
  stopJourney: vi.fn(),
}));

const mockNotificationsApi = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  dismissJourneyNotifications: vi.fn(),
}));

vi.mock('../api/alarms', () => mockAlarmsApi);
vi.mock('../api/journeys', () => mockJourneysApi);
vi.mock('../api/notifications', () => mockNotificationsApi);

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Vedant', email: 'vedant@example.com' },
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock('../components/MapDestinationPicker', () => ({
  default: ({ latitude, longitude, radiusMeters, onLocationChange }) => (
    <div data-testid="mock-map-picker">
      <span>
        Map: {latitude}, {longitude} ({radiusMeters}m)
      </span>
      <button type="button" onClick={() => onLocationChange(13.01, 77.61, 'Yelahanka')}>
        Simulate Map Click
      </button>
    </div>
  ),
}));

describe('DashboardPage Week 2 Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAlarmsApi.listAlarms.mockResolvedValue([
      {
        id: 'alarm-1',
        destinationName: 'Majestic Station',
        destinationLatitude: 12.9716,
        destinationLongitude: 77.5946,
        alertRadiusMeters: 500,
        status: 'ACTIVE',
      },
    ]);
    mockJourneysApi.getActiveJourneys.mockResolvedValue([]);
    mockJourneysApi.getJourneyHistory.mockResolvedValue({
      content: [],
      number: 0,
      totalPages: 0,
      totalElements: 0,
    });
    mockNotificationsApi.listNotifications.mockResolvedValue([]);
  });

  it('renders alarms, creates a new alarm from map coordinates, edits, deletes, and starts a journey', async () => {
    mockAlarmsApi.createAlarm.mockResolvedValue({
      id: 'alarm-2',
      destinationName: 'Yelahanka',
      destinationLatitude: 13.01,
      destinationLongitude: 77.61,
      alertRadiusMeters: 1000,
      status: 'ACTIVE',
    });
    mockAlarmsApi.updateAlarm.mockResolvedValue({
      id: 'alarm-1',
      destinationName: 'Majestic Terminal',
      destinationLatitude: 12.9716,
      destinationLongitude: 77.5946,
      alertRadiusMeters: 500,
      status: 'ACTIVE',
    });
    mockAlarmsApi.deleteAlarm.mockResolvedValue(undefined);
    mockAlarmsApi.startAlarmJourney.mockResolvedValue({
      id: 'journey-1',
      alarmId: 'alarm-1',
      destinationName: 'Majestic Station',
      journeyStatus: 'ACTIVE',
    });

    render(<DashboardPage />);

    expect(await screen.findByText('Majestic Station')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Simulate Map Click' }));
    fireEvent.click(screen.getByRole('button', { name: '1 km' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Travel Alarm' }));

    await waitFor(() => {
      expect(mockAlarmsApi.createAlarm).toHaveBeenCalledWith({
        destinationName: 'Yelahanka',
        destinationLatitude: 13.01,
        destinationLongitude: 77.61,
        alertRadiusMeters: 1000,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Destination Name'), {
      target: { value: 'Majestic Terminal' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Alarm Changes' }));

    await waitFor(() => {
      expect(mockAlarmsApi.updateAlarm).toHaveBeenCalledWith('alarm-1', {
        destinationName: 'Majestic Terminal',
        destinationLatitude: 12.9716,
        destinationLongitude: 77.5946,
        alertRadiusMeters: 500,
        status: 'ACTIVE',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Start Journey' }));
    await waitFor(() => {
      expect(mockAlarmsApi.startAlarmJourney).toHaveBeenCalledWith('alarm-1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(mockAlarmsApi.deleteAlarm).toHaveBeenCalledWith('alarm-1');
    });
  });

  it('manages active journeys, notifications, and history in the Journeys & History tab', async () => {
    mockJourneysApi.getActiveJourneys.mockResolvedValue([
      {
        id: 'journey-1',
        alarmId: 'alarm-1',
        destinationName: 'Majestic Station',
        alertRadiusMeters: 500,
        journeyStatus: 'TRIGGERED',
        startedAt: '2026-12-10T10:00:00Z',
        triggeredAt: '2026-12-10T10:20:00Z',
      },
      {
        id: 'journey-2',
        alarmId: 'alarm-2',
        destinationName: 'Silk Board',
        alertRadiusMeters: 400,
        journeyStatus: 'PAUSED',
        startedAt: '2026-12-10T10:05:00Z',
      },
    ]);
    mockJourneysApi.getJourneyHistory.mockResolvedValue({
      content: [
        {
          id: 'journey-0',
          alarmId: 'alarm-1',
          destinationName: 'Central Depot',
          alertRadiusMeters: 300,
          journeyStatus: 'COMPLETED',
          startedAt: '2026-12-09T09:00:00Z',
          endedAt: '2026-12-09T09:30:00Z',
        },
      ],
      number: 0,
      totalPages: 1,
      totalElements: 1,
    });
    mockNotificationsApi.listNotifications.mockResolvedValue([
      {
        id: 'notif-1',
        journeyId: 'journey-1',
        type: 'PROXIMITY_ALARM',
        status: 'TRIGGERED',
        message: 'Approaching destination: Majestic Station',
        triggeredAt: '2026-12-10T10:20:00Z',
      },
    ]);
    mockJourneysApi.resumeJourney.mockResolvedValue({ id: 'journey-2', journeyStatus: 'ACTIVE' });
    mockJourneysApi.stopJourney.mockResolvedValue({ id: 'journey-1', journeyStatus: 'COMPLETED' });
    mockNotificationsApi.dismissJourneyNotifications.mockResolvedValue({ dismissedCount: 1 });

    render(<DashboardPage />);

    fireEvent.click(await screen.findByRole('button', { name: /Journeys & History/i }));

    expect(await screen.findByText('Approaching destination: Majestic Station')).toBeInTheDocument();
    expect(screen.getByText('Central Depot')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() => {
      expect(mockJourneysApi.resumeJourney).toHaveBeenCalledWith('journey-2');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Alert' }));
    await waitFor(() => {
      expect(mockNotificationsApi.dismissJourneyNotifications).toHaveBeenCalledWith('journey-1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss & Complete' }));
    await waitFor(() => {
      expect(mockJourneysApi.stopJourney).toHaveBeenCalledWith('journey-1', true);
    });
  });
});
