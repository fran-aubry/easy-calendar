const UPDATE_INTERVAL_MS = 60_000;
const MIN_CHECK_GAP_MS = 10_000;

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  let hasController = Boolean(navigator.serviceWorker.controller);
  let isReloading = false;
  let lastUpdateCheck = 0;

  const triggerReload = () => {
    if (isReloading) return;
    isReloading = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hasController) {
      hasController = true;
      return;
    }
    triggerReload();
  });

  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data as { type?: string; buildId?: string } | null;
    if (data?.type === 'SW_ACTIVATED' && data.buildId && data.buildId !== __BUILD_ID__) {
      triggerReload();
    }
  });

  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      });

      const activateWaiting = (worker: ServiceWorker | null) => {
        if (worker) {
          worker.postMessage({ type: 'SKIP_WAITING' });
        }
      };

      if (registration.waiting) {
        activateWaiting(registration.waiting);
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            activateWaiting(installing);
          }
        });
      });

      const checkForUpdate = () => {
        const now = Date.now();
        if (now - lastUpdateCheck < MIN_CHECK_GAP_MS) return;
        lastUpdateCheck = now;
        void registration.update().catch(() => {
          // Ignore transient network errors while checking for updates
        });
      };

      // Check immediately, periodically while visible, and on focus / tab return / reconnect
      checkForUpdate();

      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      }, UPDATE_INTERVAL_MS);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });

      window.addEventListener('focus', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
    } catch {
      // Service worker registration may fail in restricted or private contexts; fail silently
    }
  };

  if (document.readyState === 'complete') {
    void register();
  } else {
    window.addEventListener('load', () => void register(), { once: true });
  }
}
