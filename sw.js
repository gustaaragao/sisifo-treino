const APP_VERSION = '1.0.0-dev';
const CACHE_NAME = `sisifo-treino-${APP_VERSION}`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './version.json',
  './assets/icon.svg',
  './styles/tokens.css',
  './styles/base.css',
  './styles/components.css',
  './src/main.js',
  './src/core/constants.js',
  './src/core/default-data.js',
  './src/core/storage.js',
  './src/core/store.js',
  './src/utils/id.js',
  './src/utils/format.js',
  './src/utils/workout-math.js',
  './src/utils/feedback.js',
  './src/utils/pwa.js',
  './src/services/rest-timer.js',
  './src/services/workout-session.js',
  './src/services/backup.js',
  './src/components/bottom-nav.js',
  './src/components/rest-timer-bar.js',
  './src/components/toast-stack.js',
  './src/components/modal-dialog.js',
  './src/components/update-banner.js',
  './src/components/week-strip.js',
  './src/components/line-chart.js',
  './src/components/exercise-card.js',
  './src/components/modals/workout-form-modal.js',
  './src/components/modals/exercise-form-modal.js',
  './src/components/modals/plan-form-modal.js',
  './src/components/modals/session-details-modal.js',
  './src/components/modals/session-edit-modal.js',
  './src/views/home-view.js',
  './src/views/workout-view.js',
  './src/views/plans-view.js',
  './src/views/history-view.js',
  './src/views/settings-view.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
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
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // version.json sempre tenta rede primeiro para checagem precisa de versão
  if (url.pathname.endsWith('/version.json') || url.pathname === '/version.json') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Navegação HTML: rede primeiro quando online, fallback instantâneo para cache offline
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html') || caches.match('./'))
    );
    return;
  }

  // Assets da aplicação: cache primeiro (100% instantâneo offline), fallback rede
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200 && !url.pathname.endsWith('.html')) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
