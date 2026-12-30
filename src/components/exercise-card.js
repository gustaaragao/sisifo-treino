import { SET_TYPE_META } from '../core/constants.js';
import { isStopwatchRunning } from '../services/workout-session.js';
import { formatExerciseMetaLine, resolveExerciseMetadata } from '../utils/catalog-query.js';
import { esc, formatExerciseDuration, formatNumber } from '../utils/format.js';
import {
  computeProgressionTarget,
  convertWeight,
  formatEffortLabel,
  formatLastTimeSummary,
  getLastExerciseHistory,
  isWarmupSet,
  normalizeSetType
} from '../utils/workout-math.js';

export function renderPRBadges(setObj) {
  if (isWarmupSet(setObj)) return '';
  return [
    setObj.prWeight ? '<span class="badge badge-gold">🏆 PR Carga</span>' : '',
    setObj.prReps ? '<span class="badge badge-gold">🏆 PR Reps</span>' : '',
    setObj.pr1RM && !setObj.prWeight ? '<span class="badge badge-gold">🏆 PR 1RM</span>' : '',
    setObj.prDuration ? '<span class="badge badge-gold">🏆 PR Tempo</span>' : ''
  ].filter(Boolean).join('');
}

function renderSetTypeButton(exIdx, setIdx, setObj, workingNumber) {
  const type = normalizeSetType(setObj.setType);
  const meta = SET_TYPE_META[type];
  const labelText = type === 'normal' ? `Série ${workingNumber}` : `${meta.code} · ${meta.label}`;
  return `
    <button type="button"
            class="set-type-pill set-type-${esc(type)}"
            data-action="pick-set-type"
            data-ex="${exIdx}"
            data-set="${setIdx}"
            aria-label="Tipo da série: ${esc(meta.label)}. Toque para alterar">
      ${esc(labelText)}
    </button>
  `;
}

function formatPrevSetHint(ex, prevSet, prevUnit, displayUnit) {
  if (!prevSet) return '';
  if (ex.type === 'timed') {
    return `Ant: ${formatExerciseDuration(prevSet.duration, ex.durationUnit)}`;
  }
  const w = convertWeight(prevSet.weight, prevUnit || displayUnit, displayUnit);
  if (w > 0) return `Ant: ${formatNumber(w)}×${prevSet.reps}`;
  return `Ant: ${prevSet.reps} reps`;
}

function renderEffortButton(exIdx, setIdx, setObj, effortScale) {
  if (effortScale === 'off' || isWarmupSet(setObj)) return '';
  const hasVal = setObj.rir !== null && setObj.rir !== undefined && setObj.rir !== '';
  const label = hasVal
    ? formatEffortLabel(setObj.rir, effortScale)
    : (effortScale === 'rpe' ? 'RPE' : 'RIR');
  return `
    <button type="button"
            class="effort-pill ${hasVal ? 'filled' : ''}"
            data-action="pick-set-rir"
            data-ex="${exIdx}"
            data-set="${setIdx}"
            aria-label="Definir ${effortScale === 'rpe' ? 'RPE' : 'RIR'} da série ${setIdx + 1}">
      ${esc(label)}
    </button>
  `;
}

function renderSetRow(ex, exIdx, st, setIdx, { unit, step, workingNumber, prevSet, prevUnit, effortScale }) {
  const prBadges = renderPRBadges(st);
  const type = normalizeSetType(st.setType);
  const typeBtn = renderSetTypeButton(exIdx, setIdx, st, workingNumber);
  const prevHint = !isWarmupSet(st) ? formatPrevSetHint(ex, prevSet, prevUnit, unit) : '';
  const effortBtn = ex.type !== 'timed' ? renderEffortButton(exIdx, setIdx, st, effortScale) : '';

  if (ex.type === 'timed') {
    const durStep = ex.durationUnit === 'min' ? 1 : 5;
    const swRunning = isStopwatchRunning(exIdx, setIdx);
    return `
      <div class="set-row set-row-${esc(type)} ${st.completed ? 'completed' : ''}" data-set-row="${exIdx}-${setIdx}">
        <div class="set-row-top">
          <div class="set-label">
            ${typeBtn}
            ${prevHint ? `<span class="set-prev-hint tabular">${esc(prevHint)}</span>` : ''}
            <span data-pr-slot="${exIdx}-${setIdx}">${prBadges}</span>
          </div>
          <button type="button" class="remove-set-btn" data-action="remove-set" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Remover série ${setIdx + 1}">✕</button>
        </div>
        <div class="set-controls-timed">
          <div class="stepper-group">
            <label>Duração (${esc(ex.durationUnit)})</label>
            <div class="stepper">
              <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="duration" data-delta="${-durStep}" aria-label="Diminuir duração">−</button>
              <input type="number" inputmode="decimal" step="any" min="0" class="stepper-input" value="${esc(st.duration)}" data-set-field="duration" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Duração série ${setIdx + 1}" />
              <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="duration" data-delta="${durStep}" aria-label="Aumentar duração">+</button>
            </div>
          </div>
          <button type="button" class="btn btn-secondary" style="height:46px;padding:0 12px;" data-action="toggle-ex-sw" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Cronômetro para esta série">
            ${swRunning ? '⏹' : '⏱'}
          </button>
          <button type="button" class="check-set-btn ${st.completed ? 'checked' : ''}" data-action="toggle-set" data-ex="${exIdx}" data-set="${setIdx}" aria-pressed="${st.completed ? 'true' : 'false'}" aria-label="Marcar série ${setIdx + 1} como concluída">
            ✓
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="set-row set-row-${esc(type)} ${st.completed ? 'completed' : ''}" data-set-row="${exIdx}-${setIdx}">
      <div class="set-row-top">
        <div class="set-label">
          ${typeBtn}
          ${effortBtn}
          ${prevHint ? `<span class="set-prev-hint tabular">${esc(prevHint)}</span>` : ''}
          <span data-pr-slot="${exIdx}-${setIdx}">${prBadges}</span>
        </div>
        <button type="button" class="remove-set-btn" data-action="remove-set" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Remover série ${setIdx + 1}">✕</button>
      </div>
      <div class="set-controls-grid">
        <div class="stepper-group">
          <label>Carga (${esc(unit)})</label>
          <div class="stepper">
            <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="weight" data-delta="${-step}" aria-label="Diminuir carga">−</button>
            <input type="number" inputmode="decimal" step="any" min="0" class="stepper-input" value="${esc(st.weight)}" data-set-field="weight" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Carga série ${setIdx + 1}" />
            <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="weight" data-delta="${step}" aria-label="Aumentar carga">+</button>
          </div>
        </div>
        <div class="stepper-group">
          <label>Repetições</label>
          <div class="stepper">
            <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="reps" data-delta="-1" aria-label="Diminuir repetições">−</button>
            <input type="number" inputmode="numeric" min="0" class="stepper-input" value="${esc(st.reps)}" data-set-field="reps" data-ex="${exIdx}" data-set="${setIdx}" aria-label="Repetições série ${setIdx + 1}" />
            <button type="button" class="stepper-btn" data-action="step-val" data-ex="${exIdx}" data-set="${setIdx}" data-field="reps" data-delta="1" aria-label="Aumentar repetições">+</button>
          </div>
        </div>
        <div class="check-set-wrap">
          <button type="button" class="check-set-btn ${st.completed ? 'checked' : ''}" data-action="toggle-set" data-ex="${exIdx}" data-set="${setIdx}" aria-pressed="${st.completed ? 'true' : 'false'}" aria-label="Marcar série ${setIdx + 1} como concluída">
            ✓
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderExerciseCard(ex, exIdx, { sessions, session, step, exerciseLibrary = [], effortScale = 'rir' }) {
  const isOpen = session.expandedIndex === exIdx;
  const workingSets = ex.sets.filter((s) => !isWarmupSet(s));
  const doneCount = workingSets.filter((s) => s.completed).length;
  const totalWorking = workingSets.length;
  const warmupCount = ex.sets.length - totalWorking;
  const allDone = totalWorking > 0 && doneCount === totalWorking;
  const hasPR = workingSets.some((s) => s.completed && (s.prWeight || s.prReps || s.prDuration || s.pr1RM));
  const history = getLastExerciseHistory(sessions, ex.name, session.id);
  const metaLine = formatExerciseMetaLine(resolveExerciseMetadata(ex, exerciseLibrary));

  const libEntry = exerciseLibrary.find((item) => (item.name || '').trim().toLowerCase() === (ex.name || '').trim().toLowerCase());
  const pinnedNote = libEntry?.pinnedNote || '';
  const progression = isOpen && !allDone
    ? computeProgressionTarget(ex, history, { weightStep: step, unit: session.unit })
    : null;

  let workingSeq = 0;
  const rowsHtml = isOpen
    ? ex.sets.map((st, setIdx) => {
      let prevSet = null;
      if (!isWarmupSet(st)) {
        const wIdx = workingSeq;
        workingSeq += 1;
        prevSet = history?.completedSets?.[wIdx] || null;
      }
      return renderSetRow(ex, exIdx, st, setIdx, {
        unit: session.unit,
        step,
        workingNumber: workingSeq,
        prevSet,
        prevUnit: history?.unit || session.unit,
        effortScale
      });
    }).join('')
    : '';

  const restLabel = ex.rest > 0 ? `${ex.rest}s` : 'Off';

  const pinnedBannerHtml = pinnedNote ? `
    <div class="pinned-note-banner">
      <div style="min-width:0;flex:1;">
        <span class="pinned-note-tag">📌 Nota fixa</span>
        <span class="text-sm">${esc(pinnedNote)}</span>
      </div>
      <button type="button" class="btn-icon" data-action="edit-pinned-note" data-ex="${exIdx}" aria-label="Editar nota fixa">✎</button>
    </div>
  ` : `
    <button type="button" class="pinned-note-add-btn" data-action="edit-pinned-note" data-ex="${exIdx}">
      📌 Fixar nota permanente (banco, pino, pegada...)
    </button>
  `;

  const progressionHtml = progression ? `
    <div class="progression-banner ${progression.action === 'increase_weight' ? 'progression-up' : ''}">
      <div style="min-width:0;flex:1;">
        <div class="progression-title">${progression.action === 'increase_weight' ? '↑ Sobrecarga progressiva' : '→ Próxima meta'}</div>
        <div class="text-xs text-muted tabular">${esc(progression.message)}</div>
      </div>
      <button type="button"
              class="btn btn-secondary btn-sm"
              data-action="apply-progression"
              data-ex="${exIdx}"
              data-weight="${esc(progression.suggestedWeight)}"
              data-reps="${esc(progression.suggestedReps)}">
        Aplicar
      </button>
    </div>
  ` : '';

  const bodyHtml = isOpen ? `
    <div class="exercise-card-body">
      ${pinnedBannerHtml}
      <div class="last-time-box">${formatLastTimeSummary(history, session.unit)}</div>
      ${progressionHtml}
      ${rowsHtml}
      <div class="exercise-actions-bar mt-2 mb-3">
        <button type="button" class="btn btn-secondary btn-sm" data-action="add-set" data-ex="${exIdx}">+ Série</button>
        ${ex.type !== 'timed' ? `<button type="button" class="btn btn-secondary btn-sm" data-action="generate-warmup" data-ex="${exIdx}" aria-label="Gerar séries de aquecimento">🔥 Aquecer</button>` : ''}
        ${ex.type !== 'timed' ? `<button type="button" class="btn btn-secondary btn-sm" data-action="open-plate-calc" data-ex="${exIdx}" aria-label="Abrir calculadora de anilhas">🏋 Anilhas</button>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" data-action="manual-rest" data-sec="${esc(Number(ex.rest) || 0)}" data-label="${esc(ex.name)}">⏱ ${esc(restLabel)}</button>
        <button type="button" class="btn btn-icon" data-action="edit-ex-rest" data-ex="${exIdx}" aria-label="Ajustar descanso de ${esc(ex.name)}" title="Ajustar descanso">⚙</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="exercise-info" data-ex="${exIdx}" aria-label="Como fazer ${esc(ex.name)}">ⓘ Guia</button>
        <button type="button" class="btn btn-icon" data-action="exercise-menu" data-ex="${exIdx}" aria-label="Mais opções para ${esc(ex.name)}" title="Mais opções">⋮</button>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label for="ex-note-${exIdx}">Observações desta sessão</label>
        <textarea id="ex-note-${exIdx}" class="textarea" style="min-height:60px;" placeholder="Ex.: carga subiu fácil, dor leve no ombro, cadência controlada..." data-ex-note="${exIdx}">${esc(ex.notes || '')}</textarea>
      </div>
    </div>
  ` : '';

  return `
    <article class="exercise-card ${allDone ? 'all-done' : ''}" data-ex-card="${exIdx}">
      <button type="button" class="exercise-card-header" data-action="toggle-ex-card" data-ex="${exIdx}" aria-expanded="${isOpen ? 'true' : 'false'}">
        <div style="min-width:0;flex:1;">
          <div class="exercise-card-title">
            <span>${esc(ex.name)}</span>
            ${hasPR ? '<span class="badge badge-gold" style="padding:2px 8px;">🏆 PR</span>' : ''}
            ${warmupCount > 0 ? `<span class="badge badge-warmup-mini">${warmupCount}W</span>` : ''}
          </div>
          <div class="exercise-card-sub">
            ${metaLine ? `${esc(metaLine)} · ` : ''}Meta: ${totalWorking}×${esc(ex.repsTarget || (ex.type === 'timed' ? ex.durationUnit : 'reps'))} · ${esc(restLabel)}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <span class="badge ${allDone ? 'badge-primary' : ''}" data-ex-count="${exIdx}">${doneCount}/${totalWorking} ${allDone ? '✓' : ''}</span>
          <span style="color:var(--text-muted);font-size:0.9rem;">${isOpen ? '▲' : '▼'}</span>
        </div>
      </button>
      ${bodyHtml}
    </article>
  `;
}
