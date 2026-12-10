import apiClient from './client';

export async function listAlarms() {
  const response = await apiClient.get('/alarms');
  return response.data.data;
}

export async function createAlarm(payload) {
  const response = await apiClient.post('/alarms', payload);
  return response.data.data;
}

export async function updateAlarm(alarmId, payload) {
  const response = await apiClient.put(`/alarms/${alarmId}`, payload);
  return response.data.data;
}

export async function deleteAlarm(alarmId) {
  await apiClient.delete(`/alarms/${alarmId}`);
}

export async function startAlarmJourney(alarmId) {
  const response = await apiClient.post(`/alarms/${alarmId}/start`);
  return response.data.data;
}
