/** Best-effort limit per function instance; not a distributed spending cap. */
export function createRateLimiter({ limit = 10, interval = 60_000, now = Date.now } = {}) {
  let resetsAt = 0;
  let count = 0;

  return function allowRequest() {
    const time = now();
    if (time >= resetsAt) {
      resetsAt = time + interval;
      count = 0;
    }
    if (count >= limit) return false;
    count += 1;
    return true;
  };
}
