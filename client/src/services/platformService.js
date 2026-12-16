import { api } from './apiClient.js';

export const fetchPlatforms = async () => (await api.get('/platforms')).data.platforms;
export const updatePreferences = async (prefs) => (await api.put('/users/platforms', prefs)).data.user;
