// Countdowns use absolute UTC instants + the server clock offset, so they stay right across refreshes and skewed clocks.
let offsetMs = 0;
export function setServerTime(iso) {
  const t = Date.parse(iso);
  if (!Number.isNaN(t)) offsetMs = t - Date.now();
}
export const now = () => Date.now() + offsetMs;
