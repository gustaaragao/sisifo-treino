import { DAY_NAMES_FULL, DAY_NAMES_SHORT, TABS } from '../core/constants.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import { showToast } from '../components/toast-stack.js';
import { startEmptySession, startSessionNow } from '../services/workout-session.js';
import { esc, formatClock, formatDateFull, formatVolume } from '../utils/format.js';
import { getPWAState, promptPWAInstall } from '../utils/pwa.js';
import { computeSessionStats, computeWeeklyStreak, computeWeeklySummary } from '../utils/workout-math.js';

const INSTALL_DISMISS_KEY = 'sisifo_install_dismissed_at';
const INSTALL_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

function shouldShowInstallBanner(activeSession) {
  if (activeSession) return false;
  const pwa = getPWAState();
  if (pwa.installMode !== 'browser') return false;
  if (!pwa.canPromptInstall && pwa.platform !== 'ios') return false;
  try {
    const dismissedAt = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < INSTALL_DISMISS_MS) return false;
  } catch {}
  return true;
}

export function promptAndStartWorkout(workoutId) {
  const workout = store.getWorkouts().find((w) => w.id === workoutId);
  if (!workout) {
    showToast('Treino não encontrado.', true);
    return;
  }

  const run = () => {
    startSessionNow(workout);
    showToast(`Treino "${workout.name}" iniciado!`);
  };

  if (store.state.activeSession) {
    getModal().confirm({
      title: 'Substituir treino em andamento?',
      message: `Você já tem "${store.state.activeSession.workoutName}" em andamento. Deseja descartar o atual e iniciar "${workout.name}"?`,
      confirmText: 'Iniciar novo treino',
      danger: true,
      onConfirm: run
    });
  } else {
    run();
  }
}

export function mountHomeView(container) {
  const today = new Date();
  const todayDay = today.getDay();
  const workouts = store.getWorkouts();
  const todayWorkouts = workouts.filter((w) => (w.days || []).includes(todayDay));
  const activePlan = store.getActivePlan();
  const { activeSession, sessions, settings } = store.state;
  const weekSummary = computeWeeklySummary(sessions, workouts, settings.unit, 0);
  const streak = computeWeeklyStreak(sessions, workouts, today);

  let activeBannerHtml = '';
  if (activeSession) {
    const stats = computeSessionStats(activeSession, activeSession.unit);
    const elapsed = Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000);
    activeBannerHtml = `
      <section class="card card-active-banner" aria-label="Treino em andamento">
        <div class="section-label" style="color:#e4e4e7;">
          <span>Em andamento agora</span>
          <span class="tabular">${esc(formatClock(elapsed))}</span>
        </div>
        <h2 style="margin:0 0 6px;font-size:1.2rem;">${esc(activeSession.workoutName)}</h2>
        <p class="text-muted text-sm" style="margin:0 0 12px;">
          ${stats.completedSets} de ${stats.totalSets} séries concluídas · Volume: ${esc(formatVolume(stats.totalVolume, activeSession.unit))}
        </p>
        <button type="button" class="btn btn-gold btn-block" data-home-action="resume">
          Continuar treino
        </button>
      </section>
    `;
  }

  let todayCardHtml = '';
  if (todayWorkouts.length > 0) {
    const primary = todayWorkouts[0];
    const totalSets = (primary.exercises || []).reduce((acc, e) => acc + (Number(e.sets) || 1), 0);
    todayCardHtml = `
      <section class="card card-highlight" aria-label="Treino de hoje">
        <div class="section-label">
          <span style="color:#e4e4e7;">Treino de hoje · ${esc(DAY_NAMES_FULL[todayDay])}</span>
          <span class="badge badge-primary">${(primary.exercises || []).length} exercícios</span>
        </div>
        <h2 style="margin:0 0 6px;font-size:1.35rem;font-weight:800;">${esc(primary.name)}</h2>
        <p class="text-muted text-sm" style="margin:0 0 12px;">
          ${totalSets} séries planejadas${primary.notes ? ` · ${esc(primary.notes)}` : ''}
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
          ${(primary.exercises || []).slice(0, 5).map((ex) => `
            <span class="badge">${esc(ex.name)} <span style="color:var(--text-subtle);">${ex.sets}×${esc(ex.reps)}</span></span>
          `).join('')}
          ${(primary.exercises || []).length > 5 ? `<span class="badge">+${primary.exercises.length - 5} mais</span>` : ''}
        </div>
        <button type="button" class="btn btn-primary btn-block" data-home-action="start" data-id="${esc(primary.id)}">
          ▶ Iniciar treino de hoje
        </button>
        ${todayWorkouts.length > 1 ? `
          <div class="mt-3">
            <div class="text-xs text-muted mb-2">Outros treinos marcados para hoje:</div>
            ${todayWorkouts.slice(1).map((w) => `
              <button type="button" class="btn btn-secondary btn-block mb-2" data-home-action="start" data-id="${esc(w.id)}">
                ▶ Iniciar ${esc(w.name)}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </section>
    `;
  } else {
    const restDayNote = activePlan?.restDays?.[todayDay];
    todayCardHtml = `
      <section class="card" aria-label="Dia de descanso">
        <div class="section-label">
          <span>${esc(DAY_NAMES_FULL[todayDay])}</span>
          <span class="badge badge-accent">Descanso</span>
        </div>
        <h2 style="margin:0 0 6px;font-size:1.25rem;">Dia de recuperação</h2>
        <p class="text-muted text-sm" style="margin:0 0 ${restDayNote ? '8px' : '12px'};">
          ${restDayNote
            ? esc(restDayNote)
            : `Nenhum treino programado para hoje na ficha <strong>${esc(activePlan?.name || '')}</strong>. Se quiser treinar mesmo assim, escolha um treino abaixo.`}
        </p>
        ${restDayNote ? `<p class="text-xs text-muted" style="margin:0;">Ficha <strong>${esc(activePlan?.name || '')}</strong> · Se quiser treinar mesmo assim, escolha um treino abaixo.</p>` : ''}
      </section>
    `;
  }

  const otherWorkoutsHtml = workouts.length > 0 ? workouts.map((w) => {
    const daysStr = (w.days || []).length
      ? w.days.map((d) => DAY_NAMES_SHORT[d]).join(', ')
      : 'Sem dia fixo';
    return `
      <div class="workout-list-item">
        <div class="workout-list-info">
          <div class="workout-list-title">${esc(w.name)}</div>
          <div class="workout-list-meta">${esc(daysStr)} · ${(w.exercises || []).length} exercícios</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-home-action="start" data-id="${esc(w.id)}">
          Iniciar
        </button>
      </div>
    `;
  }).join('') : `
    <div class="empty-state">
      <span class="empty-state-icon">🏋️</span>
      <h3>Nenhum treino cadastrado</h3>
      <p>Crie seu primeiro treino na aba Fichas para começar.</p>
      <button type="button" class="btn btn-primary" data-home-action="go-plans">Ir para Fichas</button>
    </div>
  `;

  const showInstallPromo = shouldShowInstallBanner(activeSession);
  const installPromoHtml = showInstallPromo ? `
    <section class="install-promo-card" aria-label="Instalar aplicativo">
      <div style="min-width:0;flex:1;">
        <div style="font-weight:700;font-size:0.9rem;">Instalar Sísifo Treino no celular</div>
        <div class="text-xs text-muted">Abre em tela cheia, 100% offline e atualiza em 1 toque.</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button type="button" class="btn btn-primary btn-sm" data-home-action="install-app">Instalar</button>
        <button type="button" class="btn-icon" data-home-action="dismiss-install" aria-label="Dispensar">✕</button>
      </div>
    </section>
  ` : '';

  container.innerHTML = `
    <header class="page-header">
      <div class="brand-header">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <path d="M6 56 L54 18 L58 22 L58 56 Z" fill="#2c2c31"/>
            <path d="M6 56 L54 18" stroke="#71717a" stroke-width="2" stroke-linecap="round"/>
            <circle cx="39" cy="22" r="9.5" fill="#d4d4d8"/>
            <circle cx="26.5" cy="28" r="2.7" fill="#f4f4f5"/>
            <path d="M25.5 31 L21.5 39" stroke="#f4f4f5" stroke-width="3.4" stroke-linecap="round"/>
            <path d="M25.5 32 L31.5 29 L32.5 26" stroke="#f4f4f5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M21.5 39 L17 44.5 L14.5 49.5" stroke="#f4f4f5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M22 39 L26 41 L24 45" stroke="#f4f4f5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <h1 class="page-title">Sísifo Treino</h1>
          <p class="page-subtitle">${esc(formatDateFull(today.toISOString()))} · Ficha: ${esc(activePlan?.name || 'Padrão')}</p>
        </div>
      </div>
    </header>

    ${installPromoHtml}
    ${activeBannerHtml}
    ${todayCardHtml}

    <section class="card" aria-label="Resumo desta semana">
      <div class="section-label">
        <span>Esta semana</span>
        <span style="display:flex;align-items:center;gap:6px;">
          ${streak.currentStreak > 0 ? `<span class="badge badge-primary tabular" title="Semanas consecutivas batendo a meta">🔥 ${streak.currentStreak} sem.</span>` : ''}
          <span class="tabular" style="color:var(--text);">${weekSummary.doneCount}/${weekSummary.plannedCount} treinos</span>
        </span>
      </div>
      <div class="stat-grid">
        <div class="stat-box">
          <span class="stat-label">Feitos</span>
          <span class="stat-value tabular">${weekSummary.doneCount}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Planejados</span>
          <span class="stat-value tabular">${weekSummary.plannedCount}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Volume</span>
          <span class="stat-value tabular">${esc(formatVolume(weekSummary.totalVolume, settings.unit))}</span>
        </div>
      </div>
      <app-week-strip id="home-week-strip"></app-week-strip>
    </section>

    <section class="card" aria-label="Escolher outro treino">
      <div class="section-label">
        <span>Escolher outro treino</span>
        <button type="button" class="btn btn-ghost btn-sm" data-home-action="go-plans">Editar fichas</button>
      </div>
      ${otherWorkoutsHtml}
      <div class="mt-3">
        <button type="button" class="btn btn-secondary btn-block btn-sm" data-home-action="start-empty">
          + Iniciar treino livre (vazio)
        </button>
      </div>
    </section>
  `;

  const strip = container.querySelector('#home-week-strip');
  if (strip) {
    strip.data = {
      plannedDays: weekSummary.plannedDays,
      doneDays: weekSummary.doneDays,
      highlightToday: true
    };
  }

  const onClick = async (e) => {
    const btn = e.target.closest('[data-home-action]');
    if (!btn) return;
    const act = btn.dataset.homeAction;
    if (act === 'start') promptAndStartWorkout(btn.dataset.id);
    else if (act === 'start-empty') {
      const runEmpty = () => {
        startEmptySession();
        showToast('Treino livre iniciado!');
      };
      if (store.state.activeSession) {
        getModal().confirm({
          title: 'Substituir treino em andamento?',
          message: `Você já tem "${store.state.activeSession.workoutName}" em andamento. Deseja descartar e iniciar um treino livre?`,
          confirmText: 'Iniciar treino livre',
          danger: true,
          onConfirm: runEmpty
        });
      } else {
        runEmpty();
      }
    } else if (act === 'resume') store.setUI({ tab: TABS.WORKOUT });
    else if (act === 'go-plans') store.setUI({ tab: TABS.PLANS });
    else if (act === 'install-app') {
      const pwa = getPWAState();
      if (pwa.canPromptInstall) {
        const res = await promptPWAInstall();
        if (res.outcome === 'accepted') showToast('Sísifo Treino instalado!');
        store.notify('ui');
      } else {
        store.setUI({ tab: TABS.SETTINGS });
      }
    } else if (act === 'dismiss-install') {
      try {
        localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
      } catch {}
      store.notify('ui');
    }
  };

  container.addEventListener('click', onClick);
  return () => container.removeEventListener('click', onClick);
}
