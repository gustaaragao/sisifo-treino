import { TABS } from '../core/constants.js';
import { store } from '../core/store.js';

const NAV_ITEMS = [
  {
    tab: TABS.HOME,
    label: 'Hoje',
    icon: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>'
  },
  {
    tab: TABS.WORKOUT,
    label: 'Treino',
    icon: '<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3 9v6"/><path d="M21 9v6"/><path d="M6.5 12h11"/>',
    hasActiveDot: true
  },
  {
    tab: TABS.PLANS,
    label: 'Fichas',
    icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 12h8"/><path d="M8 17h5"/>'
  },
  {
    tab: TABS.HISTORY,
    label: 'Evolução',
    icon: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>'
  },
  {
    tab: TABS.SETTINGS,
    label: 'Ajustes',
    icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  }
];

/**
 * Web Component <app-bottom-nav>
 * Barra inferior mobile-first sincronizada automaticamente com o Store.
 */
export class BottomNavElement extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <nav class="bottom-nav" aria-label="Navegação principal">
        <div class="bottom-nav-inner">
          ${NAV_ITEMS.map((item) => `
            <button type="button" class="nav-btn" data-tab="${item.tab}" aria-label="${item.label}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
              <span>${item.label}</span>
              ${item.hasActiveDot ? '<span class="nav-badge-dot" style="display:none;" aria-hidden="true"></span>' : ''}
            </button>
          `).join('')}
        </div>
      </nav>
    `;

    this.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-btn[data-tab]');
      if (!btn) return;
      const tab = btn.dataset.tab;
      store.setUI({
        tab,
        editingWorkoutId: tab === TABS.PLANS ? store.ui.editingWorkoutId : null
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });

    this.unsubscribe = store.subscribe(() => this.sync());
    this.sync();
  }

  disconnectedCallback() {
    if (this.unsubscribe) this.unsubscribe();
  }

  sync() {
    const activeTab = store.ui.tab === TABS.CHANGELOG
      ? (store.ui.previousTab && store.ui.previousTab !== TABS.CHANGELOG ? store.ui.previousTab : TABS.SETTINGS)
      : store.ui.tab;
    const hasSession = Boolean(store.state.activeSession);
    this.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });
    const dot = this.querySelector('.nav-badge-dot');
    if (dot) dot.style.display = hasSession ? 'block' : 'none';
  }
}

customElements.define('app-bottom-nav', BottomNavElement);
