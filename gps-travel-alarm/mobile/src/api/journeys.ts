import apiClient from './client';
import type { Journey, LocationSample, LocationSyncResult } from '../types/models';

export async function getActiveJourneys(): Promise<Journey[]> {
  const response = await apiClient.get('/journeys/active');
  return response.data.data;
}

export async function syncJourneyLocations(
  journeyId: string,
  locations: LocationSample[]
): Promise<LocationSyncResult> {
  const response = await apiClient.post(`/journeys/${journeyId}/locations`, { locations });
  return response.data.data;
}

export async function reportJourneyArrival(
  journeyId: string,
  payload: {
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    triggeredAt?: string;
  }
): Promise<Journey> {
  const response = await apiClient.post(`/journeys/${journeyId}/arrived`, payload);
  return response.data.data;
}

export async function pauseJourney(journeyId: string): Promise<Journey> {
  const response = await apiClient.post(`/journeys/${journeyId}/pause`);
  return response.data.data;
}

export async function resumeJourney(journeyId: string): Promise<Journey> {
  const response = await apiClient.post(`/journeys/${journeyId}/resume`);
  return response.data.data;
}

export async function stopJourney(journeyId: string, dismissed = false): Promise<Journey> {
  const response = await apiClient.post(`/journeys/${journeyId}/stop`, { dismissed });
  return response.data.data;
}
