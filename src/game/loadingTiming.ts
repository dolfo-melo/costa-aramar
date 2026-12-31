/** Shared minimum/automatic duration for every loading screen. */
export const LOADING_DURATION_MS = 4000;

export function remainingLoadingMs(elapsedMs: number): number {
  return Math.max(0, LOADING_DURATION_MS - Math.max(0, elapsedMs));
}

/** Don't display 100% until the full automatic loading duration has elapsed. */
export function loadingProgress(elapsedMs: number, initial = 0): number {
  const remaining = remainingLoadingMs(elapsedMs);
  if (remaining === 0) return 100;
  const t = 1 - remaining / LOADING_DURATION_MS;
  return Math.min(99, Math.round(initial + (100 - initial) * (1 - (1 - t) ** 2)));
}
