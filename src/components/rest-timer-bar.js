import { restTimer } from '../services/rest-timer.js';
import { formatClock } from '../utils/format.js';

/**
 * Web Component <app-rest-timer>
 * Barra flutuante que se inscreve no RestTimerService e atualiza só o próprio DOM.
 */
export class RestTimerBarElement extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <aside class="rest-bar" aria-label="Cronômetro de descanso">
        <div class="rest-bar-top">
          <div>
            <div class="rest-bar-label text-xs text-muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.05em;">Descanso</div>
            <div class="rest-time tabular">01:30</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="btn btn-secondary btn-sm" data-rest-action="sub15" aria-label="Reduzir 15 segundos">-15s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-rest-action="add15" aria-label="Adicionar 15 segundos">+15s</button>
            <button type="button" class="btn btn-secondary btn-sm rest-toggle-btn" data-rest-action="toggle" aria-label="Pausar ou retomar descanso">Pausar</button>
            <button type="button" class="btn btn-primary btn-sm" data-rest-action="stop" aria-label="Fechar cronômetro">OK</button>
          </div>
        </div>
        <div class="rest-progress-track">
          <div class="rest-progress-fill" style="width:100%"></div>
        </div>
      </aside>
    `;

    this.bar = this.querySelector('.rest-bar');
    this.labelEl = this.querySelector('.rest-bar-label');
    this.timeEl = this.querySelector('.rest-time');
    this.fillEl = this.querySelector('.rest-progress-fill');
    this.toggleBtn = this.querySelector('.rest-toggle-btn');

    this.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rest-action]');
      if (!btn) return;
      const act = btn.dataset.restAction;
      if (act === 'sub15') restTimer.adjust(-15);
      else if (act === 'add15') restTimer.adjust(15);
      else if (act === 'toggle') restTimer.togglePause();
      else if (act === 'stop') restTimer.stop();
    });

    this.unsubscribe = restTimer.subscribe((snap) => this.renderSnapshot(snap));
  }

  disconnectedCallback() {
    if (this.unsubscribe) this.unsubscribe();
  }

  renderSnapshot(snap) {
    if (!snap.active) {
      this.bar.classList.remove('visible', 'finished');
      return;
    }

    this.bar.classList.add('visible');
    this.bar.classList.toggle('finished', snap.finished);
    this.labelEl.textContent = snap.finished ? 'Descanso concluído! Bora próxima série' : snap.label;
    this.timeEl.textContent = snap.finished ? '00:00' : formatClock(snap.remainingSeconds);

    const pct = snap.totalSeconds > 0
      ? Math.max(0, Math.min(100, (snap.remainingSeconds / snap.totalSeconds) * 100))
      : 0;
    this.fillEl.style.width = `${snap.finished ? 100 : pct}%`;
    this.toggleBtn.textContent = snap.paused ? 'Retomar' : 'Pausar';
    this.toggleBtn.disabled = snap.finished;
  }
}

customElements.define('app-rest-timer', RestTimerBarElement);
