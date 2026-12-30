const APP_VERSION = '1.0.0-dev';
const CACHE_NAME = `sisifo-treino-${APP_VERSION}`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './version.json',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './styles/tokens.css',
  './styles/base.css',
  './styles/components.css',
  './src/main.js',
  './src/core/constants.js',
  './src/core/changelog-data.js',
  './src/core/default-data.js',
  './src/core/exercise-catalog.js',
  './src/core/storage.js',
  './src/core/store.js',
  './src/utils/id.js',
  './src/utils/format.js',
  './src/utils/catalog-query.js',
  './src/utils/changelog.js',
  './src/utils/workout-math.js',
  './src/utils/feedback.js',
  './src/utils/pwa.js',
  './src/services/rest-timer.js',
  './src/services/workout-session.js',
  './src/services/backup.js',
  './src/services/onboarding-tour.js',
  './src/components/bottom-nav.js',
  './src/components/rest-timer-bar.js',
  './src/components/toast-stack.js',
  './src/components/modal-dialog.js',
  './src/components/onboarding-tour.js',
  './src/components/update-banner.js',
  './src/components/week-strip.js',
  './src/components/month-calendar.js',
  './src/components/line-chart.js',
  './src/components/muscle-map.js',
  './src/components/exercise-demo.js',
  './src/components/exercise-card.js',
  './src/components/modals/workout-form-modal.js',
  './src/components/modals/exercise-form-modal.js',
  './src/components/modals/exercise-detail-modal.js',
  './src/components/modals/exercise-picker-modal.js',
  './src/components/modals/plate-calculator-modal.js',
  './src/components/modals/body-metric-modal.js',
  './src/components/modals/backup-import-modal.js',
  './src/components/modals/plan-form-modal.js',
  './src/components/modals/session-details-modal.js',
  './src/components/modals/session-edit-modal.js',
  './src/views/home-view.js',
  './src/views/workout-view.js',
  './src/views/plans-view.js',
  './src/views/history-view.js',
  './src/views/settings-view.js',
  './src/views/changelog-view.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: 'reload' }))
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'GET_VERSION') {
    event.ports?.[0]?.postMessage({ version: APP_VERSION });
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // version.json sempre tenta rede sem cache para checagem precisa da versão remota
  if (url.pathname.endsWith('/version.json') || url.pathname === '/version.json') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .catch(() => caches.open(CACHE_NAME).then((cache) => cache.match('./version.json')))
    );
    return;
  }

  // Navegação HTML: Cache-First dentro do CACHE_NAME atual (evita version skew HTML v2 + JS v1)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match('./index.html').then((cachedIndex) => {
          if (cachedIndex) return cachedIndex;
          return cache.match('./').then((cachedRoot) => cachedRoot || fetch(event.request));
        })
      )
    );
    return;
  }

  // Assets da aplicação: estritamente isolados no CACHE_NAME da versão ativa
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && !url.pathname.endsWith('.html')) {
            const clone = response.clone();
            cache.put(event.request, clone);
          }
          return response;
        });
      })
    )
  );
});
