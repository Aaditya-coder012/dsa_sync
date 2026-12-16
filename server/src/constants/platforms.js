// Platform labels come from clist.by resource hosts. They are metadata, not API clients.
const PLATFORMS = Object.freeze([
  { id: 'codeforces', name: 'Codeforces', host: 'codeforces.com' },
  { id: 'leetcode', name: 'LeetCode', host: 'leetcode.com' },
  { id: 'codechef', name: 'CodeChef', host: 'codechef.com' },
]);
const PLATFORM_IDS = PLATFORMS.map((p) => p.id);
const getPlatform = (id) => PLATFORMS.find((p) => p.id === id) || null;
module.exports = { PLATFORMS, PLATFORM_IDS, getPlatform };
