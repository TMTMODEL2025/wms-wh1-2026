/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const pendingWrites = new Map<string, () => string>();
const scheduledTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Schedules a non-blocking, debounced localStorage.setItem call so JSON.stringify
 * of large datasets inside Firestore onSnapshot callbacks never stalls the UI thread.
 */
export function scheduleLocalStorageJsonWrite(
  key: string,
  getData: () => unknown,
  delayMs = 250
): void {
  if (typeof window === "undefined") return;

  pendingWrites.set(key, () => JSON.stringify(getData()));

  const existingTimer = scheduledTimers.get(key);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const flush = () => {
    scheduledTimers.delete(key);
    const serializer = pendingWrites.get(key);
    pendingWrites.delete(key);
    if (!serializer) return;

    const runWrite = () => {
      try {
        window.localStorage.setItem(key, serializer());
      } catch {
        // Ignore QuotaExceededError or private-mode storage restrictions
      }
    };

    const ric = (window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;

    if (typeof ric === "function") {
      ric(runWrite, { timeout: 1000 });
    } else {
      runWrite();
    }
  };

  scheduledTimers.set(key, setTimeout(flush, delayMs));
}
