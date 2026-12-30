import { store } from '../core/store.js';
import {
  finishOnboardingTour,
  getOnboardingState,
  nextOnboardingStep,
  prevOnboardingStep,
  skipOnboardingTour,
  subscribeOnboarding
} from '../services/onboarding-tour.js';
import { esc, formatNumber } from '../utils/format.js';
import { convertWeight } from '../utils/workout-math.js';

const STEP_WEIGHT_OPTIONS = Object.freeze([1, 2.5, 5]);
const VIEWPORT_MARGIN = 12;
const SPOTLIGHT_PAD = 6;
const CARD_GAP = 12;

function isEditableElement(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.isContentEditable);
}

function findTargetElement(step) {
  if (!step) return null;
  if (step.selector) {
    const primary = document.querySelector(step.selector);
    if (primary) return primary;
  }
  if (step.fallbackSelector) {
    const fallback = document.querySelector(step.fallbackSelector);
    if (fallback) return fallback;
  }
  return null;
}

/**
 * Web Component <app-onboarding-tour> (Light DOM).
 * Renderiza spotlight interativo + card responsivo ancorado sobre o elemento alvo.
 */
export class OnboardingTourElement extends HTMLElement {
  constructor() {
    super();
    this.unsubscribeOnboarding = null;
    this.unsubscribeStore = null;
    this.activeStepId = null;
    this.rafId = null;
    this.timers = [];
    this.listenersAttached = false;

    this.handleClick = this.handleClick.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleViewportChange = this.handleViewportChange.bind(this);
  }

  connectedCallback() {
    this.addEventListener('click', this.handleClick);
    this.unsubscribeOnboarding = subscribeOnboarding((state) => {
      this.render(state);
    });
    this.unsubscribeStore = store.subscribe(({ reason }) => {
      if (reason === 'meta') return;
      const tour = getOnboardingState();
      if (!tour.active) return;
      if (tour.step?.interactiveSetup) {
        this.render(tour, { shouldScroll: false });
      } else {
        this.scheduleReposition();
      }
    });
    this.render(getOnboardingState());
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.handleClick);
    if (typeof this.unsubscribeOnboarding === 'function') {
      this.unsubscribeOnboarding();
      this.unsubscribeOnboarding = null;
    }
    if (typeof this.unsubscribeStore === 'function') {
      this.unsubscribeStore();
      this.unsubscribeStore = null;
    }
    this.detachGlobalListeners();
    this.clearScheduled();
  }

  attachGlobalListeners() {
    if (this.listenersAttached) return;
    document.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleViewportChange);
    window.addEventListener('scroll', this.handleViewportChange, { passive: true, capture: true });
    this.listenersAttached = true;
  }

  detachGlobalListeners() {
    if (!this.listenersAttached) return;
    document.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleViewportChange);
    window.removeEventListener('scroll', this.handleViewportChange, { capture: true });
    this.listenersAttached = false;
  }

  clearScheduled() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers = [];
  }

  scheduleReposition() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.positionElements();
    });
  }

  handleViewportChange() {
    this.scheduleReposition();
  }

  handleKeyDown(e) {
    const tour = getOnboardingState();
    if (!tour.active) return;
    if (document.querySelector('app-modal .modal-backdrop.open')) return;
    if (isEditableElement(document.activeElement)) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      skipOnboardingTour();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextOnboardingStep();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevOnboardingStep();
    }
  }

  handleClick(e) {
    const btn = e.target.closest('[data-tour-action]');
    if (!btn) return;
    const action = btn.dataset.tourAction;

    if (action === 'skip') {
      skipOnboardingTour();
    } else if (action === 'prev') {
      prevOnboardingStep();
    } else if (action === 'next') {
      nextOnboardingStep();
    } else if (action === 'finish') {
      finishOnboardingTour();
    } else if (action === 'unit') {
      const nextUnit = btn.dataset.val === 'lb' ? 'lb' : 'kg';
      const oldUnit = store.state.settings.unit === 'lb' ? 'lb' : 'kg';
      if (oldUnit === nextUnit) return;
      store.state.settings.unit = nextUnit;
      const active = store.state.activeSession;
      if (active && active.unit !== nextUnit) {
        active.exercises.forEach((ex) => {
          if (ex.type === 'timed') return;
          ex.sets.forEach((st) => {
            st.weight = convertWeight(st.weight, oldUnit, nextUnit);
          });
        });
        active.unit = nextUnit;
      }
      store.persist({ render: true });
    } else if (action === 'step') {
      const nextStep = Number(btn.dataset.val);
      if (!STEP_WEIGHT_OPTIONS.includes(nextStep)) return;
      store.state.settings.weightStep = nextStep;
      store.persist({ render: true });
    }
  }

  render(tour, { shouldScroll = true } = {}) {
    if (!tour || !tour.active || !tour.step) {
      this.activeStepId = null;
      this.detachGlobalListeners();
      this.clearScheduled();
      this.setAttribute('aria-hidden', 'true');
      this.innerHTML = '';
      return;
    }

    const { step, stepIndex, totalSteps } = tour;
    const isFirst = stepIndex === 0;
    const isLast = stepIndex >= totalSteps - 1;
    const stepChanged = this.activeStepId !== step.id;
    this.activeStepId = step.id;

    const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);
    const tips = Array.isArray(step.tips) ? step.tips : [];
    const currentUnit = store.state.settings?.unit === 'lb' ? 'lb' : 'kg';
    const currentStepVal = Number(store.state.settings?.weightStep) || 2.5;

    const setupHtml = step.interactiveSetup ? `
      <div class="onboarding-setup" aria-label="Configuração rápida">
        <div class="field mb-2">
          <label>Unidade de carga</label>
          <div class="segmented" style="margin-bottom:0;">
            <button type="button" class="segmented-btn ${currentUnit === 'kg' ? 'active' : ''}" data-tour-action="unit" data-val="kg" aria-pressed="${currentUnit === 'kg'}">kg</button>
            <button type="button" class="segmented-btn ${currentUnit === 'lb' ? 'active' : ''}" data-tour-action="unit" data-val="lb" aria-pressed="${currentUnit === 'lb'}">lb</button>
          </div>
        </div>
        <div class="field" style="margin-bottom:0;">
          <label>Passo de carga (${esc(currentUnit)})</label>
          <div class="segmented" style="margin-bottom:0;">
            ${STEP_WEIGHT_OPTIONS.map((opt) => {
              const active = Math.abs(currentStepVal - opt) < 0.01;
              return `<button type="button" class="segmented-btn ${active ? 'active' : ''}" data-tour-action="step" data-val="${esc(opt)}" aria-pressed="${active}">${esc(formatNumber(opt, 1))}</button>`;
            }).join('')}
          </div>
        </div>
      </div>
    ` : '';

    this.setAttribute('aria-hidden', 'false');
    this.innerHTML = `
      <div class="onboarding-tour-root" data-tour-step="${esc(step.id)}" data-tour-tab="${esc(step.tab)}">
        <div class="onboarding-backdrop" aria-hidden="true"></div>
        <div class="onboarding-spotlight" aria-hidden="true"></div>
        <div class="onboarding-card" role="dialog" aria-modal="true" aria-labelledby="onboarding-tour-title" tabindex="-1">
          <div class="onboarding-card-head">
            <div class="onboarding-top-row">
              <span class="onboarding-counter tabular">Passo ${stepIndex + 1} de ${totalSteps}</span>
              <button type="button" class="btn btn-ghost btn-sm onboarding-skip-btn" data-tour-action="skip">Pular</button>
            </div>
            <div class="onboarding-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${totalSteps}" aria-valuenow="${stepIndex + 1}" aria-label="Progresso do tour">
              <div class="onboarding-progress-fill" style="width:${progressPct}%;"></div>
            </div>
          </div>
          <div class="onboarding-body">
            <h2 id="onboarding-tour-title" class="onboarding-title">${esc(step.title)}</h2>
            <p class="onboarding-desc">${esc(step.description)}</p>
            ${tips.length ? `
              <ul class="onboarding-tips">
                ${tips.map((tip) => `<li>${esc(tip)}</li>`).join('')}
              </ul>
            ` : ''}
            ${setupHtml}
          </div>
          <div class="onboarding-actions">
            <button type="button" class="btn btn-secondary onboarding-nav-btn" data-tour-action="prev" ${isFirst ? 'disabled' : ''}>Anterior</button>
            ${isLast
              ? '<button type="button" class="btn btn-primary onboarding-nav-btn" data-tour-action="finish">Concluir</button>'
              : '<button type="button" class="btn btn-primary onboarding-nav-btn" data-tour-action="next">Próximo</button>'}
          </div>
        </div>
      </div>
    `;

    this.attachGlobalListeners();
    this.clearScheduled();

    if (shouldScroll && stepChanged) {
      const target = findTargetElement(step);
      if (target && typeof target.scrollIntoView === 'function') {
        try {
          target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch {
          target.scrollIntoView(true);
        }
      } else if (typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }

    this.scheduleReposition();
    // Recalcula após render pós-navegação e término de scroll suave
    this.timers.push(setTimeout(() => this.positionElements(), 100));
    this.timers.push(setTimeout(() => this.positionElements(), 320));
  }

  positionElements() {
    const tour = getOnboardingState();
    if (!tour.active) return;

    const backdrop = this.querySelector('.onboarding-backdrop');
    const spotlight = this.querySelector('.onboarding-spotlight');
    const card = this.querySelector('.onboarding-card');
    if (!card || !backdrop || !spotlight) return;

    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;

    const target = findTargetElement(tour.step);
    let rect = null;
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        rect = r;
      }
    }

    const maxCardWidth = Math.max(260, Math.min(420, vw - VIEWPORT_MARGIN * 2));
    const maxViewportCardHeight = Math.max(120, vh - VIEWPORT_MARGIN * 2);
    card.style.width = `${maxCardWidth}px`;
    card.style.maxHeight = `${maxViewportCardHeight}px`;

    if (!rect) {
      backdrop.classList.add('is-visible');
      spotlight.classList.remove('is-visible');
      card.classList.add('is-centered');
      card.style.top = '50%';
      card.style.left = '50%';
      card.style.transform = 'translate(-50%, -50%)';
      return;
    }

    // Posiciona o anel de spotlight ao redor do alvo com pequena folga
    const spotTop = Math.max(4, rect.top - SPOTLIGHT_PAD);
    const spotLeft = Math.max(4, rect.left - SPOTLIGHT_PAD);
    const spotRight = Math.min(vw - 4, rect.right + SPOTLIGHT_PAD);
    const spotBottom = Math.min(vh - 4, rect.bottom + SPOTLIGHT_PAD);
    const spotWidth = Math.max(20, spotRight - spotLeft);
    const spotHeight = Math.max(20, spotBottom - spotTop);

    backdrop.classList.remove('is-visible');
    spotlight.classList.add('is-visible');
    spotlight.style.top = `${Math.round(spotTop)}px`;
    spotlight.style.left = `${Math.round(spotLeft)}px`;
    spotlight.style.width = `${Math.round(spotWidth)}px`;
    spotlight.style.height = `${Math.round(spotHeight)}px`;

    // Mede altura natural do card (resetando maxHeight para o máximo da viewport antes de medir)
    card.classList.remove('is-centered');
    card.style.transform = 'none';

    const bodyEl = card.querySelector('.onboarding-body');
    const headEl = card.querySelector('.onboarding-card-head');
    const actionsEl = card.querySelector('.onboarding-actions');
    const cs = window.getComputedStyle ? window.getComputedStyle(card) : null;
    const padV = cs
      ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0)
      : 32;
    const borderV = cs
      ? (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)
      : 2;
    const measuredNatural = (headEl && bodyEl && actionsEl)
      ? Math.ceil(headEl.offsetHeight + bodyEl.scrollHeight + actionsEl.offsetHeight + padV + borderV + 20)
      : (card.getBoundingClientRect().height || 260);
    const cardHeight = Math.min(measuredNatural, maxViewportCardHeight);

    const spaceBelow = vh - VIEWPORT_MARGIN - (spotBottom + CARD_GAP);
    const spaceAbove = spotTop - CARD_GAP - VIEWPORT_MARGIN;
    const minComfortable = Math.min(cardHeight, 300);

    let top;
    let allowedHeight;

    if (spaceBelow >= cardHeight) {
      top = spotBottom + CARD_GAP;
      allowedHeight = Math.min(maxViewportCardHeight, spaceBelow);
    } else if (spaceAbove >= cardHeight) {
      top = spotTop - CARD_GAP - cardHeight;
      allowedHeight = Math.min(maxViewportCardHeight, spaceAbove);
    } else if (spaceBelow >= minComfortable && spaceBelow >= spaceAbove) {
      top = spotBottom + CARD_GAP;
      allowedHeight = Math.min(maxViewportCardHeight, spaceBelow);
    } else if (spaceAbove >= minComfortable) {
      allowedHeight = Math.min(maxViewportCardHeight, spaceAbove);
      top = spotTop - CARD_GAP - allowedHeight;
    } else {
      // Alvo muito alto para caber o card com folga acima ou abaixo:
      // ancora o card com segurança na base da viewport para nunca cortar texto ou botões.
      allowedHeight = maxViewportCardHeight;
      top = Math.max(VIEWPORT_MARGIN, vh - VIEWPORT_MARGIN - cardHeight);
    }

    top = Math.round(Math.max(VIEWPORT_MARGIN, Math.min(top, vh - VIEWPORT_MARGIN - 80)));
    const safeMaxHeight = Math.max(80, Math.floor(Math.min(allowedHeight, vh - VIEWPORT_MARGIN - top)));

    card.style.maxHeight = `${safeMaxHeight}px`;
    card.style.top = `${top}px`;

    // Ajuste final de segurança: garante que a base do card nunca ultrapasse vh - VIEWPORT_MARGIN
    const finalRect = card.getBoundingClientRect();
    if (finalRect.bottom > vh - VIEWPORT_MARGIN) {
      const clampedTop = Math.max(VIEWPORT_MARGIN, Math.floor(vh - VIEWPORT_MARGIN - finalRect.height));
      card.style.top = `${clampedTop}px`;
    }

    const centeredLeft = Math.round((vw - maxCardWidth) / 2);
    const left = Math.max(VIEWPORT_MARGIN, Math.min(centeredLeft, vw - VIEWPORT_MARGIN - maxCardWidth));
    card.style.left = `${left}px`;
  }
}

customElements.define('app-onboarding-tour', OnboardingTourElement);
