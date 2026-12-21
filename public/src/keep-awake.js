let wanted = false;
let lock = null;

async function update() {
  if (!wanted) {
    lock?.release();
    lock = null;
    return;
  }
  if (document.hidden || (lock && !lock.released)) return;
  try {
    const newLock = await navigator.wakeLock.request('screen');
    if (wanted) lock = newLock;
    else newLock.release();
  } catch {
    // Unsupported or refused, for example in battery saver: the screen just turns off as usual.
  }
}

/** Keeps the screen on while `awake` is true. The browser drops the lock when the page is hidden. */
export function keepAwake(awake) {
  if (awake === wanted) return;
  wanted = awake;
  update();
}

document.addEventListener('visibilitychange', update);
