const CACHE_NAME = 'meus-treinos-v2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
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
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate para resposta instantânea offline e atualização em segundo plano
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
