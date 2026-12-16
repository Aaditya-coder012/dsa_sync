import { api } from './apiClient.js';

export const fetchContests = (params, signal) => api.get('/contests', { params, signal });
export const fetchContest = (id, signal) => api.get(`/contests/${id}`, { signal });
