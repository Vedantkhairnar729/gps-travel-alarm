import apiClient from './client';

export async function listNotifications() {
  const response = await apiClient.get('/notifications');
  return response.data.data;
}

export async function dismissJourneyNotifications(journeyId) {
  const response = await apiClient.post(`/notifications/journeys/${journeyId}/dismiss`);
  return response.data.data;
}
