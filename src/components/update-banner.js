import { applyPWAUpdate, subscribePWA } from '../utils/pwa.js';

/**
 * Web Component <app-update-banner>
 * Aparece discretamente no topo quando o Service Worker baixa uma nova versão da Vercel.
 */
export class UpdateBannerElement extends HTMLElement {
  connectedCallback() {
    this.dismissed = false;
    this.innerHTML = `
      <div class="update-banner" role="status" aria-live="polite" style="display:none;">
        <div class="update-banner-text">
          <strong>Nova versão disponível</strong>
          <span class="text-xs text-muted">Seus treinos e histórico serão mantidos.</span>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" data-update-action="apply">Atualizar</button>
          <button type="button" class="btn-icon" data-update-action="dismiss" aria-label="Dispensar aviso">✕</button>
        </div>
      </div>
    `;

    this.banner = this.querySelector('.update-banner');
    this.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-update-action]');
      if (!btn) return;
      if (btn.dataset.updateAction === 'apply') {
        applyPWAUpdate();
      } else if (btn.dataset.updateAction === 'dismiss') {
        this.dismissed = true;
        this.banner.style.display = 'none';
      }
    });

    this.unsubscribe = subscribePWA((info) => {
      this.banner.style.display = info.updateAvailable && !this.dismissed ? 'flex' : 'none';
    });
  }

  disconnectedCallback() {
    if (this.unsubscribe) this.unsubscribe();
  }
}

customElements.define('app-update-banner', UpdateBannerElement);
