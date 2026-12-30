import { esc } from '../utils/format.js';
import { applyPWAUpdate, subscribePWA } from '../utils/pwa.js';

/**
 * Web Component <app-update-banner>
 * Aparece discretamente no topo quando o Service Worker termina de baixar uma nova versão.
 */
export class UpdateBannerElement extends HTMLElement {
  connectedCallback() {
    this.dismissedVersion = null;
    this.currentVersionKey = null;

    this.innerHTML = `
      <div class="update-banner" role="status" aria-live="polite" style="display:none;">
        <div class="update-banner-text">
          <strong id="ub-title">Nova versão disponível</strong>
          <span class="text-xs text-muted">Seus treinos e histórico serão mantidos.</span>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" id="ub-apply-btn" data-update-action="apply">Atualizar</button>
          <button type="button" class="btn-icon" id="ub-dismiss-btn" data-update-action="dismiss" aria-label="Dispensar aviso">✕</button>
        </div>
      </div>
    `;

    this.banner = this.querySelector('.update-banner');
    this.titleEl = this.querySelector('#ub-title');
    this.applyBtn = this.querySelector('#ub-apply-btn');
    this.dismissBtn = this.querySelector('#ub-dismiss-btn');

    this.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-update-action]');
      if (!btn) return;
      if (btn.dataset.updateAction === 'apply') {
        this.applyBtn.disabled = true;
        this.applyBtn.textContent = 'Aplicando...';
        this.dismissBtn.style.display = 'none';
        applyPWAUpdate();
      } else if (btn.dataset.updateAction === 'dismiss') {
        this.dismissedVersion = this.currentVersionKey || 'waiting';
        this.banner.style.display = 'none';
      }
    });

    this.unsubscribe = subscribePWA((info) => {
      const versionKey = info.remoteVersion || 'waiting';
      this.currentVersionKey = versionKey;
      const activePhase =
        info.updatePhase === 'ready' ||
        info.updatePhase === 'downloading' ||
        info.updatePhase === 'applying';
      const shouldShow =
        info.updateAvailable &&
        activePhase &&
        this.dismissedVersion !== versionKey;

      this.banner.style.display = shouldShow ? 'flex' : 'none';
      if (!shouldShow) return;

      this.titleEl.innerHTML = info.remoteVersion
        ? `Nova versão disponível <span class="tabular">(v${esc(info.remoteVersion.replace(/^v/i, ''))})</span>`
        : 'Nova versão disponível';

      const downloading = info.updatePhase === 'downloading';
      const applying = info.updatePhase === 'applying';
      const busy = downloading || applying;
      this.applyBtn.disabled = busy;
      if (downloading) {
        this.applyBtn.textContent = info.apkDownloadProgress > 0
          ? `Baixando ${info.apkDownloadProgress}%`
          : 'Baixando...';
      } else if (applying) {
        this.applyBtn.textContent = info.isNativeApk ? 'Instalando...' : 'Aplicando...';
      } else {
        this.applyBtn.textContent = 'Atualizar';
      }
      this.dismissBtn.style.display = busy ? 'none' : 'inline-flex';
    });
  }

  disconnectedCallback() {
    if (this.unsubscribe) this.unsubscribe();
  }
}

customElements.define('app-update-banner', UpdateBannerElement);
