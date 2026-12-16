import { api, apiUrl } from './apiClient.js';

export const calendarConnectUrl = () => apiUrl('/calendar/connect');
export const syncContest = async (contestId) => (await api.post(`/calendar/sync/${contestId}`)).data;
export const removeEvent = async (contestId) => (await api.del(`/calendar/event/${contestId}`)).data;
