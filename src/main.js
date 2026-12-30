import './components/bottom-nav.js';
import './components/exercise-demo.js';
import './components/line-chart.js';
import './components/modal-dialog.js';
import './components/month-calendar.js';
import './components/muscle-map.js';
import './components/onboarding-tour.js';
import './components/rest-timer-bar.js';
import './components/toast-stack.js';
import './components/update-banner.js';
import './components/week-strip.js';

import { TABS } from './core/constants.js';
import { storage } from './core/storage.js';
import { store } from './core/store.js';
import { showToast } from './components/toast-stack.js';
import { setKeepScreenOn } from './utils/feedback.js';
import { initPWA } from './utils/pwa.js';
import { mountChangelogView } from './views/changelog-view.js';
import { mountHistoryView } from './views/history-view.js';
import { mountHomeView } from './views/home-view.js';
import { mountPlansView } from './views/plans-view.js';
import { mountSettingsView } from './views/settings-view.js';
import { mountWorkoutView } from './views/workout-view.js';

const VIEW_REGISTRY = {
  [TABS.HOME]: mountHomeView,
  [TABS.WORKOUT]: mountWorkoutView,
  [TABS.PLANS]: mountPlansView,
  [TABS.HISTORY]: mountHistoryView,
  [TABS.SETTINGS]: mountSettingsView,
  [TABS.CHANGELOG]: mountChangelogView
};

let currentCleanup = null;

function renderActiveView() {
  const container = document.getElementById('app-container');
  if (!container) return;

  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  const mountFn = VIEW_REGISTRY[store.ui.tab] || mountHomeView;
  currentCleanup = mountFn(container);
}

function syncScreenAwake({ force = false } = {}) {
  const shouldKeepOn = Boolean(store.state.activeSession) && store.state.settings?.keepScreenOn !== false;
  setKeepScreenOn(shouldKeepOn, { force });
}

async function bootstrap() {
  initPWA();

  store.subscribe(({ reason }) => {
    if (reason === 'meta') return; // atualização silenciosa (ex.: digitação em input)
    syncScreenAwake();
    renderActiveView();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      storage.save(store.state);
    } else {
      syncScreenAwake({ force: true });
    }
  });

  window.addEventListener('sisifo:before-update', () => {
    storage.save(store.state);
  });

  await store.init();

  try {
    const updatedVer = sessionStorage.getItem('sisifo_just_updated');
    if (updatedVer) {
      sessionStorage.removeItem('sisifo_just_updated');
      const label = updatedVer !== '1' ? ` (${updatedVer})` : '';
      showToast(`App atualizado${label}! Seus treinos foram mantidos.`);
    }
  } catch {}
}

bootstrap();
