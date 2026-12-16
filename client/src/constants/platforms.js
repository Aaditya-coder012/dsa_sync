// Frontend copy of stable identifiers (the server remains the source of truth via GET /api/platforms).
export const PLATFORMS = [
  { id: 'codeforces', name: 'Codeforces', stripe: 'bg-cf', text: 'text-cf' },
  { id: 'leetcode', name: 'LeetCode', stripe: 'bg-lc', text: 'text-lc' },
  { id: 'codechef', name: 'CodeChef', stripe: 'bg-cc', text: 'text-cc' },
];
export const getPlatform = (id) => PLATFORMS.find((p) => p.id === id);
export const STATUS_OPTIONS = [
  { value: 'active', label: 'Upcoming and live' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'live', label: 'Live now' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];
