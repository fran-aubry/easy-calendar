import { randomUUID } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function createBuildId(): string {
  return `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
}

function buildServiceWorkerSource(buildId: string): string {
  return `// Auto-generated per build — do not edit manually
const BUILD_ID = ${JSON.stringify(buildId)};
const CACHE_NAME = 'easy-calendar-' + BUILD_ID;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('easy-calendar-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
      const clients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clients) {
        client.postMessage({ type: 'SW_ACTIVATED', buildId: BUILD_ID });
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  // Network-first for HTML navigations so users always get the latest deployment
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || (await caches.match('/index.html')) || Response.error();
        })
    );
    return;
  }

  // Cache-first for Vite content-hashed assets (purged automatically on next BUILD_ID)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })
    );
  }
});
`;
}

function serviceWorkerPlugin(buildId: string): Plugin {
  return {
    name: 'easy-calendar-service-worker',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: buildServiceWorkerSource(buildId),
      });
    },
  };
}

export default defineConfig(() => {
  const buildId = createBuildId();

  return {
    plugins: [react(), serviceWorkerPlugin(buildId)],
    define: {
      __BUILD_ID__: JSON.stringify(buildId),
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'lucide-react'],
            'vendor-holidays': ['date-holidays'],
            'vendor-firebase': ['firebase/app', 'firebase/firestore'],
          },
        },
      },
    },
  };
});
