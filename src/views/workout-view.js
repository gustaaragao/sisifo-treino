import { DAY_NAMES_SHORT, REST_PRESETS, RIR_OPTIONS, SET_TYPE_META, WEIGHT_STEP_OPTIONS } from '../core/constants.js';
import { store } from '../core/store.js';
import { renderExerciseCard, renderPRBadges } from '../components/exercise-card.js';
import { getModal } from '../components/modal-dialog.js';
import { openExerciseDetailModal } from '../components/modals/exercise-detail-modal.js';
import { openExercisePickerModal } from '../components/modals/exercise-picker-modal.js';
import { openPlateCalculatorModal } from '../components/modals/plate-calculator-modal.js';
import { showToast } from '../components/toast-stack.js';
import { restTimer } from '../services/rest-timer.js';
import {
  addExerciseToActiveSession,
  addSetToExercise,
  applyProgressionSuggestion,
  applyWeightToExerciseSets,
  commitFinishedSession,
  copySetValuesToPending,
  discardActiveSession,
  getRunningStopwatches,
  hasActiveSessionStructureChanged,
  insertWarmupSetsForExercise,
  moveExerciseInActiveSession,
  removeExerciseFromActiveSession,
  removeSetFromExercise,
  replaceExerciseInActiveSession,
  setExerciseSetRir,
  setExerciseSetType,
  startEmptySession,
  stepSetField,
  toggleExerciseStopwatch,
  toggleSetCompleted,
  updateExerciseNote,
  updateExerciseRest,
  updateSetField
} from '../services/workout-session.js';
import { resolveExerciseMetadata } from '../utils/catalog-query.js';
import { triggerHaptic } from '../utils/feedback.js';
import { esc, formatClock, formatDurationHuman, formatNumber, formatVolume } from '../utils/format.js';
import { computeSessionStats, isWarmupSet, normalizeSetType } from '../utils/workout-math.js';
import { promptAndStartWorkout } from './home-view.js';

function updateLiveBadges(container, exIdx, setIdx) {
  const sess = store.state.activeSession;
  if (!sess) return;
  const ex = sess.exercises[exIdx];
  const st = ex?.sets[setIdx];

  if (ex && st) {
    const prSlot = container.querySelector(`[data-pr-slot="${exIdx}-${setIdx}"]`);
    if (prSlot) prSlot.innerHTML = renderPRBadges(st);

    const workingSets = ex.sets.filter((s) => !isWarmupSet(s));
    const doneCount = workingSets.filter((s) => s.completed).length;
    const allDone = workingSets.length > 0 && doneCount === workingSets.length;
    const exCountEl = container.querySelector(`[data-ex-count="${exIdx}"]`);
    if (exCountEl) {
      exCountEl.textContent = `${doneCount}/${workingSets.length} ${allDone ? '✓' : ''}`.trim();
      exCountEl.classList.toggle('badge-primary', allDone);
    }
    const cardEl = container.querySelector(`[data-ex-card="${exIdx}"]`);
    if (cardEl) cardEl.classList.toggle('all-done', allDone);
  }

  const stats = computeSessionStats(sess, sess.unit);
  const setsBadge = container.querySelector('#active-sets-badge');
  const volBadge = container.querySelector('#active-vol-badge');
  if (setsBadge) setsBadge.textContent = `${stats.completedSets}/${stats.totalSets} séries`;
  if (volBadge) volBadge.textContent = formatVolume(stats.totalVolume, sess.unit);
}

function openSetRirModal(exIdx, setIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return;

  const scale = store.state.settings.effortScale || 'rir';
  const current = st.rir !== undefined && st.rir !== null ? Number(st.rir) : null;
  const modal = getModal();

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">${scale === 'rpe' ? 'Esforço (RPE)' : 'Repetições na reserva (RIR)'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <p class="text-xs text-muted mb-3">Registre quão perto da falha muscular você chegou nesta série.</p>
    <div class="set-type-sheet-list">
      ${RIR_OPTIONS.map((opt) => {
        const isActive = current !== null && Math.abs(current - opt.rir) < 0.01;
        const primaryLabel = scale === 'rpe' ? `RPE ${formatNumber(opt.rpe, 1)}` : opt.label;
        const secondaryLabel = scale === 'rpe' ? opt.label : `RPE ${formatNumber(opt.rpe, 1)}`;
        return `
          <button type="button" class="set-type-option ${isActive ? 'active' : ''}" data-pick-rir="${opt.rir}">
            <span class="effort-pill ${isActive ? 'filled' : ''}">${esc(primaryLabel)}</span>
            <span style="min-width:0;flex:1;text-align:left;">
              <strong style="display:block;font-size:0.9rem;">${esc(opt.desc)}</strong>
              <span class="text-xs text-muted">Equivalente a ${esc(secondaryLabel)}</span>
            </span>
          </button>
        `;
      }).join('')}
    </div>
    ${current !== null ? `
      <div class="mt-3">
        <button type="button" class="btn btn-secondary btn-block btn-sm" data-pick-rir="clear">Limpar marcação</button>
      </div>
    ` : ''}
  `, {
    onMount(sheet) {
      sheet.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-pick-rir]');
        if (!btn) return;
        const raw = btn.dataset.pickRir;
        setExerciseSetRir(exIdx, setIdx, raw === 'clear' ? null : Number(raw));
        modal.close();
      });
    }
  });
}

function openPinnedNoteModal(exIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex) return;

  const currentNote = store.getExercisePinnedNote(ex.name);
  const modal = getModal();

  modal.open(`
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Nota fixa do exercício</h2>
        <div class="text-xs text-muted">${esc(ex.name)}</div>
      </div>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <p class="text-xs text-muted mb-3">
      Esta nota fica salva permanentemente para <strong>${esc(ex.name)}</strong> e aparece em todos os seus treinos futuros (ideal para regulagem de banco, altura do pino e dicas de execução).
    </p>
    <div class="field">
      <label for="pinned-note-input">Nota permanente</label>
      <textarea id="pinned-note-input" class="textarea" placeholder="Ex.: Banco no furo 4 · polia na altura do ombro · pegada neutra...">${esc(currentNote)}</textarea>
    </div>
    <div class="btn-row">
      ${currentNote ? '<button type="button" class="btn btn-danger btn-sm" id="btn-clear-pinned">Remover</button>' : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-modal-action="close">Cancelar</button>
      <button type="button" class="btn btn-primary btn-sm" id="btn-save-pinned">Salvar nota</button>
    </div>
  `, {
    onMount(sheet) {
      const ta = sheet.querySelector('#pinned-note-input');
      sheet.querySelector('#btn-save-pinned')?.addEventListener('click', () => {
        store.setExercisePinnedNote(ex, ta?.value || '');
        modal.close();
        showToast('Nota fixa salva!');
      });
      sheet.querySelector('#btn-clear-pinned')?.addEventListener('click', () => {
        store.setExercisePinnedNote(ex, '');
        modal.close();
        showToast('Nota fixa removida.');
      });
    }
  });
}

function openSetTypeModal(exIdx, setIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return;

  const currentType = normalizeSetType(st.setType);
  const hasPendingAfter = ex.sets.slice(setIdx + 1).some((s) => !s.completed && !isWarmupSet(s));
  const modal = getModal();

  const optionsHtml = Object.entries(SET_TYPE_META).map(([key, meta]) => `
    <button type="button"
            class="set-type-option ${currentType === key ? 'active' : ''}"
            data-pick-type="${esc(key)}">
      <span class="set-type-pill set-type-${esc(key)}">${esc(meta.code || 'N')}</span>
      <span style="min-width:0;flex:1;text-align:left;">
        <strong style="display:block;font-size:0.95rem;">${esc(meta.label)}</strong>
        <span class="text-xs text-muted">${esc(meta.desc)}</span>
      </span>
      ${currentType === key ? '<span class="badge badge-primary">Atual</span>' : ''}
    </button>
  `).join('');

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Tipo de série e atalhos</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <div class="set-type-sheet-list">
      ${optionsHtml}
    </div>
    ${hasPendingAfter ? `
      <div class="mt-3" style="padding-top:12px;border-top:1px solid var(--border);">
        <button type="button" class="btn btn-secondary btn-block" id="btn-copy-set-pending">
          ↓ Copiar valores desta série para as pendentes
        </button>
      </div>
    ` : ''}
  `, {
    onMount(sheet) {
      sheet.addEventListener('click', (e) => {
        const opt = e.target.closest('[data-pick-type]');
        if (opt) {
          const picked = opt.dataset.pickType;
          setExerciseSetType(exIdx, setIdx, picked);
          modal.close();
          showToast(`Série marcada como ${SET_TYPE_META[picked].label}.`);
        }
      });
      sheet.querySelector('#btn-copy-set-pending')?.addEventListener('click', () => {
        const count = copySetValuesToPending(exIdx, setIdx);
        modal.close();
        if (count > 0) showToast(`Valores copiados para ${count} série(s) pendente(s).`);
      });
    }
  });
}

function openExerciseRestModal(exIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex) return;

  const modal = getModal();
  const canSavePlan = Boolean(sess.workoutId);

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Descanso · ${esc(ex.name)}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <p class="text-sm text-muted mb-3">Escolha o tempo de descanso automático após cada série válida deste exercício.</p>
    <div class="rest-presets-grid mb-3">
      ${REST_PRESETS.map((sec) => `
        <button type="button" class="filter-chip ${ex.rest === sec ? 'active' : ''}" data-rest-preset="${sec}">
          ${sec === 0 ? 'Desligado' : `${sec}s`}
        </button>
      `).join('')}
    </div>
    <div class="field">
      <label for="custom-rest-sec">Personalizado (segundos)</label>
      <input id="custom-rest-sec" type="number" inputmode="numeric" min="0" max="600" class="input" value="${esc(ex.rest)}" />
    </div>
    ${canSavePlan ? `
      <label class="checkbox-row mb-3">
        <input type="checkbox" id="save-rest-plan" />
        <span class="text-sm">Atualizar também o descanso padrão na ficha</span>
      </label>
    ` : ''}
    <div class="btn-row">
      <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
      <button type="button" class="btn btn-primary" id="btn-save-rest">Aplicar</button>
    </div>
  `, {
    onMount(sheet) {
      const inp = sheet.querySelector('#custom-rest-sec');
      const savePlanChk = sheet.querySelector('#save-rest-plan');
      sheet.addEventListener('click', (e) => {
        const preset = e.target.closest('[data-rest-preset]');
        if (!preset) return;
        const sec = Number(preset.dataset.restPreset);
        if (inp) inp.value = sec;
        sheet.querySelectorAll('[data-rest-preset]').forEach((el) => el.classList.toggle('active', el === preset));
      });
      sheet.querySelector('#btn-save-rest')?.addEventListener('click', () => {
        const val = Math.max(0, Math.floor(Number(inp?.value) || 0));
        const saveToPlan = Boolean(savePlanChk?.checked);
        updateExerciseRest(exIdx, val, { saveToPlan });
        modal.close();
        showToast(val > 0 ? `Descanso ajustado para ${val}s.` : 'Descanso automático desligado para este exercício.');
      });
    }
  });
}

function openQuickCustomSessionExerciseModal(initialName = '', { replaceIndex = null } = {}) {
  const modal = getModal();
  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">${replaceIndex !== null ? 'Substituir por personalizado' : 'Novo exercício no treino'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="quick-session-ex-form">
      <div class="field">
        <label for="qs-ex-name">Nome do exercício</label>
        <input id="qs-ex-name" type="text" class="input" required placeholder="Ex.: Elevação pélvica máquina" value="${esc(initialName)}" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="qs-ex-sets">Séries</label>
          <input id="qs-ex-sets" type="number" inputmode="numeric" min="1" max="15" class="input" value="3" />
        </div>
        <div class="field">
          <label for="qs-ex-reps">Faixa de reps</label>
          <input id="qs-ex-reps" type="text" class="input" value="8-12" />
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">${replaceIndex !== null ? 'Substituir' : 'Adicionar'}</button>
      </div>
    </form>
  `, {
    onMount(sheet) {
      sheet.querySelector('#quick-session-ex-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = sheet.querySelector('#qs-ex-name').value.trim();
        if (!name) return;
        const payload = {
          name,
          type: 'strength',
          sets: Math.max(1, Number(sheet.querySelector('#qs-ex-sets').value) || 3),
          reps: sheet.querySelector('#qs-ex-reps').value.trim() || '8-12',
          rest: store.state.settings.defaultRest || 90
        };
        modal.close();
        if (replaceIndex !== null) {
          replaceExerciseInActiveSession(replaceIndex, payload);
          showToast(`Exercício trocado para "${name}".`);
        } else {
          addExerciseToActiveSession(payload);
          showToast(`"${name}" adicionado ao treino!`);
        }
      });
    }
  });
}

function openExerciseMenuModal(exIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex) return;

  const modal = getModal();
  const meta = resolveExerciseMetadata(ex, store.state.exerciseLibrary);
  const canMoveUp = exIdx > 0;
  const canMoveDown = exIdx < sess.exercises.length - 1;
  const hasCompleted = ex.sets.some((s) => s.completed);

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">${esc(ex.name)}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <div class="set-type-sheet-list">
      <button type="button" class="set-type-option" id="ex-menu-swap">
        <span style="font-size:1.15rem;">⇄</span>
        <span style="flex:1;text-align:left;">
          <strong style="display:block;">Trocar exercício (aparelho ocupado)</strong>
          <span class="text-xs text-muted">Abre sugestões do mesmo grupo muscular e puxa o último histórico</span>
        </span>
      </button>
      ${canMoveUp ? `
        <button type="button" class="set-type-option" id="ex-menu-up">
          <span style="font-size:1.15rem;">↑</span>
          <span style="flex:1;text-align:left;"><strong>Mover para cima</strong></span>
        </button>
      ` : ''}
      ${canMoveDown ? `
        <button type="button" class="set-type-option" id="ex-menu-down">
          <span style="font-size:1.15rem;">↓</span>
          <span style="flex:1;text-align:left;"><strong>Mover para baixo</strong></span>
        </button>
      ` : ''}
      <button type="button" class="set-type-option set-type-option-danger" id="ex-menu-remove">
        <span style="font-size:1.15rem;">🗑</span>
        <span style="flex:1;text-align:left;">
          <strong style="display:block;">Remover deste treino</strong>
          <span class="text-xs text-muted">Remove apenas desta sessão em andamento</span>
        </span>
      </button>
    </div>
  `, {
    onMount(sheet) {
      sheet.querySelector('#ex-menu-swap')?.addEventListener('click', () => {
        openExercisePickerModal({
          title: `Trocar · ${ex.name}`,
          initialMuscle: meta.primaryMuscle || 'all',
          onSelect: (chosen) => {
            replaceExerciseInActiveSession(exIdx, chosen);
            showToast(`Trocado para "${chosen.name}"!`);
          },
          onCreateCustom: (query) => openQuickCustomSessionExerciseModal(query, { replaceIndex: exIdx })
        });
      });

      sheet.querySelector('#ex-menu-up')?.addEventListener('click', () => {
        modal.close();
        moveExerciseInActiveSession(exIdx, -1);
      });

      sheet.querySelector('#ex-menu-down')?.addEventListener('click', () => {
        modal.close();
        moveExerciseInActiveSession(exIdx, 1);
      });

      sheet.querySelector('#ex-menu-remove')?.addEventListener('click', () => {
        const doRemove = () => {
          removeExerciseFromActiveSession(exIdx);
          showToast(`"${ex.name}" removido do treino.`);
        };
        if (hasCompleted) {
          modal.confirm({
            title: 'Remover exercício?',
            message: `Você já concluiu séries em "${ex.name}". Deseja remover mesmo assim?`,
            confirmText: 'Remover',
            danger: true,
            onConfirm: doRemove
          });
        } else {
          modal.close();
          doRemove();
        }
      });
    }
  });
}

function promptFinishWorkout() {
  const sess = store.state.activeSession;
  if (!sess) return;
  const stats = computeSessionStats(sess, sess.unit);
  const structureChanged = hasActiveSessionStructureChanged();
  const modal = getModal();

  if (stats.completedSets === 0) {
    modal.confirm({
      title: 'Nenhuma série concluída',
      message: 'Você ainda não marcou nenhuma série como concluída. Deseja finalizar e salvar mesmo assim?',
      confirmText: 'Salvar mesmo assim',
      onConfirm: () => {
        commitFinishedSession();
        showToast('Treino salvo no histórico!');
      }
    });
    return;
  }

  const durationSec = Math.max(60, Math.floor((Date.now() - new Date(sess.startedAt).getTime()) / 1000));
  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Finalizar treino?</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <div class="stat-grid mb-3">
      <div class="stat-box"><span class="stat-label">Duração</span><span class="stat-value tabular">${esc(formatDurationHuman(durationSec))}</span></div>
      <div class="stat-box"><span class="stat-label">Séries</span><span class="stat-value tabular">${stats.completedSets}/${stats.totalSets}</span></div>
      <div class="stat-box"><span class="stat-label">Volume</span><span class="stat-value tabular">${esc(formatVolume(stats.totalVolume, sess.unit))}</span></div>
    </div>
    ${stats.prCount > 0 ? `<div class="badge badge-gold mb-2">🏆 ${stats.prCount} recorde(s) pessoal(is) batido(s)!</div>` : ''}
    ${structureChanged ? `
      <label class="checkbox-row mb-2">
        <input type="checkbox" id="finish-sync-plan" />
        <span class="text-sm">Atualizar a ficha original com os exercícios/séries alterados hoje</span>
      </label>
    ` : ''}
    <p class="text-muted text-sm mb-3" style="margin-top:6px;">O treino será salvo no seu histórico e os gráficos serão atualizados.</p>
    <div class="btn-row">
      <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
      <button type="button" class="btn btn-primary" id="btn-confirm-finish">Salvar treino</button>
    </div>
  `, {
    onMount(sheet) {
      sheet.querySelector('#btn-confirm-finish')?.addEventListener('click', () => {
        const syncPlan = Boolean(sheet.querySelector('#finish-sync-plan')?.checked);
        modal.close();
        commitFinishedSession({ syncPlan });
        if (store.state.settings.vibrationEnabled) triggerHaptic('success');
        showToast(syncPlan ? 'Treino salvo e ficha atualizada!' : 'Treino salvo no histórico!');
      });
    }
  });
}

function promptDiscardWorkout() {
  const sess = store.state.activeSession;
  if (!sess) return;
  getModal().confirm({
    title: 'Descartar treino atual?',
    message: `Todas as séries anotadas em "${sess.workoutName}" serão apagadas e não entrarão no histórico.`,
    confirmText: 'Descartar treino',
    danger: true,
    onConfirm: () => {
      discardActiveSession();
      showToast('Treino descartado.');
    }
  });
}

export function mountWorkoutView(container) {
  const sess = store.state.activeSession;

  if (!sess) {
    const workouts = store.getWorkouts();
    const todayDay = new Date().getDay();
    const todayWorkout = workouts.find((w) => (w.days || []).includes(todayDay));

    container.innerHTML = `
      <header class="page-header">
        <div>
          <h1 class="page-title">Modo Treino</h1>
          <p class="page-subtitle">Escolha um treino para começar a registrar</p>
        </div>
      </header>
      <section class="card">
        <div class="empty-state" style="padding:20px 8px 16px;">
          <span class="empty-state-icon">💪</span>
          <h3>Nenhum treino em andamento</h3>
          <p>Suas séries são salvas automaticamente a cada marcação, sem risco de perder dados.</p>
          ${todayWorkout ? `
            <button type="button" class="btn btn-primary btn-block mb-2" data-action="start-workout" data-id="${esc(todayWorkout.id)}">
              ▶ Iniciar treino de hoje: ${esc(todayWorkout.name)}
            </button>
          ` : ''}
          <button type="button" class="btn btn-secondary btn-block mb-3" data-action="start-empty">
            + Iniciar treino livre (montar na hora)
          </button>
        </div>
        ${workouts.map((w) => `
          <div class="workout-list-item">
            <div class="workout-list-info">
              <div class="workout-list-title">${esc(w.name)}</div>
              <div class="workout-list-meta">${(w.days || []).map((d) => DAY_NAMES_SHORT[d]).join(', ') || 'Avulso'} · ${(w.exercises || []).length} exercícios</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-action="start-workout" data-id="${esc(w.id)}">Iniciar</button>
          </div>
        `).join('')}
      </section>
    `;

    const onEmptyClick = (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'start-workout') promptAndStartWorkout(btn.dataset.id);
      else if (btn.dataset.action === 'start-empty') {
        startEmptySession();
        showToast('Treino livre iniciado! Adicione seus exercícios.');
      }
    };
    container.addEventListener('click', onEmptyClick);
    return () => container.removeEventListener('click', onEmptyClick);
  }

  const stats = computeSessionStats(sess, sess.unit);
  const elapsed = Math.floor((Date.now() - new Date(sess.startedAt).getTime()) / 1000);
  const step = store.state.settings.weightStep;

  container.innerHTML = `
    <div class="active-header-bar">
      <div class="active-header-top">
        <div style="min-width:0;">
          <h1 class="page-title" style="font-size:1.15rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sess.workoutName)}</h1>
          <div class="active-metrics mt-2" style="margin-top:4px;">
            <span class="badge tabular">⏱ <span id="active-session-clock">${esc(formatClock(elapsed))}</span></span>
            <span class="badge tabular" id="active-sets-badge">${stats.completedSets}/${stats.totalSets} séries</span>
            <span class="badge badge-primary tabular" id="active-vol-badge">${esc(formatVolume(stats.totalVolume, sess.unit))}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-icon" data-action="discard-workout" aria-label="Descartar treino" title="Descartar treino">🗑</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="finish-workout">Finalizar</button>
        </div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="text-xs text-muted">Toque no exercício para abrir as séries</span>
        <button type="button" class="step-toggle-chip" data-action="quick-toggle-step" aria-label="Alternar incremento de carga">
          Passo carga: ±${formatNumber(step, 1)} ${esc(sess.unit)} ⇄
        </button>
      </div>
    </div>

    ${sess.exercises.length > 0 ? sess.exercises.map((ex, idx) => renderExerciseCard(ex, idx, {
      sessions: store.state.sessions,
      session: sess,
      step,
      exerciseLibrary: store.state.exerciseLibrary,
      effortScale: store.state.settings.effortScale || 'rir'
    })).join('') : `
      <section class="card">
        <div class="empty-state" style="padding:20px 10px;">
          <span class="empty-state-icon">🏋️</span>
          <h3>Treino livre pronto</h3>
          <p>Toque no botão abaixo para adicionar exercícios da biblioteca ou personalizados.</p>
        </div>
      </section>
    `}

    <div class="card mt-3">
      <button type="button" class="btn btn-secondary btn-block mb-2" data-action="add-session-exercise">
        + Adicionar exercício ao treino
      </button>
      <button type="button" class="btn btn-primary btn-block" data-action="finish-workout">
        ✓ Finalizar treino e salvar no histórico
      </button>
    </div>
  `;

  const onClick = (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'finish-workout') {
      promptFinishWorkout();
    } else if (action === 'discard-workout') {
      promptDiscardWorkout();
    } else if (action === 'quick-toggle-step') {
      const idx = WEIGHT_STEP_OPTIONS.indexOf(Number(store.state.settings.weightStep));
      const next = WEIGHT_STEP_OPTIONS[(idx + 1) % WEIGHT_STEP_OPTIONS.length];
      store.state.settings.weightStep = next;
      showToast(`Incremento ajustado para ±${formatNumber(next, 1)} ${sess.unit}`);
      store.persist({ render: true });
    } else if (action === 'toggle-ex-card') {
      const exIdx = Number(btn.dataset.ex);
      sess.expandedIndex = sess.expandedIndex === exIdx ? -1 : exIdx;
      store.persist({ render: true });
    } else if (action === 'pick-set-type') {
      openSetTypeModal(Number(btn.dataset.ex), Number(btn.dataset.set));
    } else if (action === 'pick-set-rir') {
      openSetRirModal(Number(btn.dataset.ex), Number(btn.dataset.set));
    } else if (action === 'edit-pinned-note') {
      openPinnedNoteModal(Number(btn.dataset.ex));
    } else if (action === 'apply-progression') {
      const exIdx = Number(btn.dataset.ex);
      const weight = Number(btn.dataset.weight);
      const reps = Number(btn.dataset.reps);
      const count = applyProgressionSuggestion(exIdx, { weight, reps });
      if (count > 0) {
        showToast(`Meta aplicada (${formatNumber(weight)} ${sess.unit} × ${reps}) em ${count} série(s)!`);
      } else {
        showToast('Nenhuma série pendente para aplicar.', true);
      }
    } else if (action === 'generate-warmup') {
      const res = insertWarmupSetsForExercise(Number(btn.dataset.ex));
      if (res.added > 0) {
        showToast(`${res.added} série(s) de aquecimento gerada(s) para ${formatNumber(res.workingWeight)} ${sess.unit}!`);
      } else if (res.reason === 'no-weight') {
        showToast('Defina a carga da 1ª série válida antes de gerar aquecimento.', true);
      } else {
        showToast('Carga muito baixa para gerar rampa de aquecimento.', true);
      }
    } else if (action === 'edit-ex-rest') {
      openExerciseRestModal(Number(btn.dataset.ex));
    } else if (action === 'open-plate-calc') {
      const exIdx = Number(btn.dataset.ex);
      const ex = sess.exercises?.[exIdx];
      if (!ex) return;
      const meta = resolveExerciseMetadata(ex, store.state.exerciseLibrary);
      const refSet = ex.sets.find((s) => !s.completed && !isWarmupSet(s))
        || ex.sets.find((s) => !isWarmupSet(s))
        || ex.sets[0];
      openPlateCalculatorModal({
        initialWeight: refSet?.weight || 0,
        unit: sess.unit,
        equipment: meta.equipment || ex.equipment || 'barbell',
        exerciseName: ex.name,
        onApply: (weight, { applyAll }) => {
          const count = applyWeightToExerciseSets(exIdx, weight, { applyAll });
          if (count > 0) {
            showToast(`Carga ${formatNumber(weight)} ${sess.unit} aplicada em ${count} série(s).`);
          } else {
            showToast('Nenhuma série pendente para aplicar.', true);
          }
        }
      });
    } else if (action === 'exercise-menu') {
      openExerciseMenuModal(Number(btn.dataset.ex));
    } else if (action === 'add-session-exercise') {
      openExercisePickerModal({
        title: 'Adicionar exercício ao treino',
        onSelect: (chosen) => {
          addExerciseToActiveSession(chosen);
          showToast(`"${chosen.name}" adicionado ao treino!`);
        },
        onCreateCustom: (query) => openQuickCustomSessionExerciseModal(query)
      });
    } else if (action === 'step-val') {
      const exIdx = Number(btn.dataset.ex);
      const setIdx = Number(btn.dataset.set);
      const field = btn.dataset.field;
      const result = stepSetField(exIdx, setIdx, field, Number(btn.dataset.delta));
      if (result) {
        const inp = container.querySelector(`input[data-set-field="${field}"][data-ex="${exIdx}"][data-set="${setIdx}"]`);
        if (inp) inp.value = result.set[field];
        updateLiveBadges(container, exIdx, setIdx);
      }
    } else if (action === 'toggle-set') {
      const res = toggleSetCompleted(Number(btn.dataset.ex), Number(btn.dataset.set));
      if (res?.completed) {
        if (store.state.settings.vibrationEnabled) {
          triggerHaptic(res.gotPR ? 'success' : 'light');
        }
        if (res.gotPR) showToast('🏆 Novo recorde pessoal! Série salva.');
        else if (res.restSkipped === 'dropset') showToast('Drop set salvo! Descanso pulado automaticamente.');
        else showToast('Série concluída e salva!');
      }
    } else if (action === 'toggle-ex-sw') {
      const started = toggleExerciseStopwatch(Number(btn.dataset.ex), Number(btn.dataset.set));
      if (!started) showToast('Tempo registrado!');
    } else if (action === 'add-set') {
      if (addSetToExercise(Number(btn.dataset.ex))) showToast('Série adicionada.');
    } else if (action === 'remove-set') {
      if (removeSetFromExercise(Number(btn.dataset.ex), Number(btn.dataset.set))) {
        showToast('Série removida.');
      } else {
        showToast('Mantenha pelo menos 1 série no exercício.', true);
      }
    } else if (action === 'manual-rest') {
      const sec = Number(btn.dataset.sec);
      restTimer.start(sec > 0 ? sec : store.state.settings.defaultRest || 90, `Descanso · ${btn.dataset.label || ''}`);
    } else if (action === 'exercise-info') {
      const ex = sess.exercises?.[Number(btn.dataset.ex)];
      if (ex) openExerciseDetailModal(ex, { initialTab: 'howto' });
    }
  };

  // Atualizações cirúrgicas em inputs sem re-renderizar o DOM (evita fechar teclado no celular)
  const onInput = (e) => {
    const target = e.target;
    if (target.matches('[data-set-field]')) {
      const exIdx = Number(target.dataset.ex);
      const setIdx = Number(target.dataset.set);
      updateSetField(exIdx, setIdx, target.dataset.setField, target.value);
      updateLiveBadges(container, exIdx, setIdx);
    } else if (target.matches('[data-ex-note]')) {
      updateExerciseNote(Number(target.dataset.exNote), target.value);
    }
  };

  // Ticker local apenas para o relógio da sessão e cronômetros de exercícios de tempo
  const timerId = setInterval(() => {
    const clockEl = container.querySelector('#active-session-clock');
    if (clockEl) {
      const sec = Math.floor((Date.now() - new Date(sess.startedAt).getTime()) / 1000);
      clockEl.textContent = formatClock(sec);
    }

    for (const [key, sw] of getRunningStopwatches().entries()) {
      if (!sw.running) continue;
      const [exIdx, setIdx] = key.split('_').map(Number);
      const ex = sess.exercises?.[exIdx];
      const st = ex?.sets?.[setIdx];
      if (!ex || !st) continue;
      const elapsedSec = sw.baseSeconds + Math.floor((Date.now() - sw.startedAt) / 1000);
      const val = ex.durationUnit === 'min' ? Math.round((elapsedSec / 60) * 10) / 10 : elapsedSec;
      st.duration = val;
      const inp = container.querySelector(`input[data-set-field="duration"][data-ex="${exIdx}"][data-set="${setIdx}"]`);
      if (inp && document.activeElement !== inp) inp.value = val;
    }
  }, 250);

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);

  return () => {
    clearInterval(timerId);
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
  };
}
