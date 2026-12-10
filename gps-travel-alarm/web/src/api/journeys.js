import apiClient from './client';

export async function getActiveJourneys() {
  const response = await apiClient.get('/journeys/active');
  return response.data.data;
}

export async function getJourneyHistory(page = 0, size = 10) {
  const response = await apiClient.get('/journeys/history', {
    params: { page, size },
  });
  return response.data.data;
}

export async function pauseJourney(journeyId) {
  const response = await apiClient.post(`/journeys/${journeyId}/pause`);
  return response.data.data;
}

export async function resumeJourney(journeyId) {
  const response = await apiClient.post(`/journeys/${journeyId}/resume`);
  return response.data.data;
}

export async function stopJourney(journeyId, dismissed = false) {
  const response = await apiClient.post(`/journeys/${journeyId}/stop`, { dismissed });
  return response.data.data;
}
