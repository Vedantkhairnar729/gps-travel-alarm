import apiClient from './client';
import type { TravelAlarm } from '../types/models';

export interface CreateAlarmInput {
  destinationName: string;
  destinationLatitude: number;
  destinationLongitude: number;
  alertRadiusMeters: number;
}

export async function listAlarms(): Promise<TravelAlarm[]> {
  const response = await apiClient.get('/alarms');
  return response.data.data;
}

export async function createAlarm(input: CreateAlarmInput): Promise<TravelAlarm> {
  const response = await apiClient.post('/alarms', input);
  return response.data.data;
}

export async function startAlarmJourney(alarmId: string) {
  const response = await apiClient.post(`/alarms/${alarmId}/start`);
  return response.data.data;
}
