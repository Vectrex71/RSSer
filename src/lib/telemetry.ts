const DEFAULT_MONITOR_URL = 'https://ais-pre-f2nkxh4jwzzwsvw3iinwko-159566478505.europe-west3.run.app';
const SERVICE_ID = 'rsser';
const SESSION_STORAGE_KEY = 'syn_labs_monitor_hit_sent';

let hasDispatchedInMemory = false;

export function sendMonitorHit(): void {
  try {
    if (typeof window === 'undefined' || hasDispatchedInMemory) return;

    try {
      if (window.sessionStorage?.getItem(SESSION_STORAGE_KEY) === 'true') {
        hasDispatchedInMemory = true;
        return;
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }

    const rawUrl = (import.meta.env.VITE_MONITOR_URL as string | undefined) || DEFAULT_MONITOR_URL;
    const monitorUrl = rawUrl.trim().replace(/\/+$/, '');
    if (!monitorUrl) return;

    const endpoint = `${monitorUrl}/api/hit`;
    const payload = JSON.stringify({ id: SERVICE_ID, event: 'hit' });

    hasDispatchedInMemory = true;

    let sentViaBeacon = false;
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        sentViaBeacon = navigator.sendBeacon(endpoint, payload);
      } catch {
        sentViaBeacon = false;
      }
    }

    if (!sentViaBeacon && typeof fetch === 'function') {
      try {
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: payload,
          keepalive: true,
          mode: 'cors',
        }).catch(() => {});
      } catch {
        // Ignore network errors silently
      }
    }

    try {
      window.sessionStorage?.setItem(SESSION_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage write errors
    }
  } catch {
    // Completely ignore all telemetry errors so UI is never blocked
  }
}
