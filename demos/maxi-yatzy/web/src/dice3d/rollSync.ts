// Lets the game wait for the dice: with the 3D tray a roll lasts until the
// dice rest (or the player taps to skip); with flat dice it lasts a fixed time.
let activeTrays = 0;
let waiters: (() => void)[] = [];

/** Safety limit: never hold the game longer than this, whatever the tray does. */
const LONGEST_MS = 2000;

export function setTrayActive(active: boolean) {
  activeTrays = Math.max(0, activeTrays + (active ? 1 : -1));
}

/** Called by the tray when the dice of a roll are at rest. */
export function rollSettled() {
  const ready = waiters;
  waiters = [];
  for (const resolve of ready) resolve();
}

/** Resolves when the roll that just started is shown; `fallbackMs` without a 3D tray. */
export function waitForRoll(fallbackMs: number): Promise<void> {
  if (!activeTrays) return new Promise((resolve) => setTimeout(resolve, fallbackMs));
  return new Promise((resolve) => {
    const timer = setTimeout(done, LONGEST_MS);
    function done() {
      clearTimeout(timer);
      resolve();
    }
    waiters.push(done);
  });
}
