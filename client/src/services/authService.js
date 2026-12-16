import { api, apiUrl } from './apiClient.js';

export const getCurrentUser = async () => (await api.get('/auth/me')).data.user;
export const logout = () => api.post('/auth/logout');
// Full-page navigation: Google's consent screen cannot be loaded via fetch.
export const googleLoginUrl = (returnTo = '/dashboard') => `${apiUrl('/auth/google')}?returnTo=${encodeURIComponent(returnTo)}`;
