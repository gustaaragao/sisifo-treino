import { isStopwatchRunning } from '../services/workout-session.js';
import { formatExerciseMetaLine, resolveExerciseMetadata } from '../utils/catalog-query.js';
import { esc } from '../utils/format.js';
import { formatLastTimeSummary, getLastExerciseHistory } from '../utils/workout-math.js';

export function renderPRBadges(setObj) {
  return [
    setObj.prWeight ? '<span class="badge badge-gold">🏆 PR Carga</span>' : '',
    setObj.prReps ? '<span class="badge badge-gold">🏆 PR Reps</span>' : '',
    setObj.prDuration ? '<span class="badge badge-gold">🏆 PR Tempo</span>' : ''
  ].filter(Boolean).join('');
}

function renderSetRow(ex, exIdx, st, setIdx, { unit, step }) {
  const prBadges = renderPRBadges(st);

  if (ex.type === 'timed') {
    const durStep = ex.durationUnit === 'min' ? 1 : 5;
    const swRunning = isStopwatchRunning(exIdx, setIdx);
    return `
      <div class="set-row ${st.completed ? 'completed' : ''}" data-set-row="${exIdx}-${setIdx}">
        <div class="set-row-top">
          <div class="set-label">
            <span>Série ${setIdx + 1}</span>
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
    <div class="set-row ${st.completed ? 'completed' : ''}" data-set-row="${exIdx}-${setIdx}">
      <div class="set-row-top">
        <div class="set-label">
          <span>Série ${setIdx + 1}</span>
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

export function renderExerciseCard(ex, exIdx, { sessions, session, step, exerciseLibrary = [] }) {
  const isOpen = session.expandedIndex === exIdx;
  const doneCount = ex.sets.filter((s) => s.completed).length;
  const allDone = ex.sets.length > 0 && doneCount === ex.sets.length;
  const hasPR = ex.sets.some((s) => s.completed && (s.prWeight || s.prReps || s.prDuration));
  const history = getLastExerciseHistory(sessions, ex.name, session.id);
  const metaLine = formatExerciseMetaLine(resolveExerciseMetadata(ex, exerciseLibrary));

  const bodyHtml = isOpen ? `
    <div class="exercise-card-body">
      <div class="last-time-box">${formatLastTimeSummary(history, session.unit)}</div>
      ${ex.sets.map((st, setIdx) => renderSetRow(ex, exIdx, st, setIdx, { unit: session.unit, step })).join('')}
      <div class="btn-row mt-2 mb-3">
        <button type="button" class="btn btn-secondary btn-sm" data-action="add-set" data-ex="${exIdx}">+ Série</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="manual-rest" data-sec="${ex.rest}" data-label="${esc(ex.name)}">⏱ ${ex.rest}s</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="exercise-info" data-ex="${exIdx}" aria-label="Como fazer ${esc(ex.name)}">ⓘ Guia</button>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label for="ex-note-${exIdx}">Observações deste exercício</label>
        <textarea id="ex-note-${exIdx}" class="textarea" style="min-height:60px;" placeholder="Ex.: banco no furo 3, pegada neutra, subiu fácil..." data-ex-note="${exIdx}">${esc(ex.notes || '')}</textarea>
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
          </div>
          <div class="exercise-card-sub">
            ${metaLine ? `${esc(metaLine)} · ` : ''}Meta: ${ex.sets.length}×${esc(ex.repsTarget || (ex.type === 'timed' ? ex.durationUnit : 'reps'))} · ${ex.rest}s
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <span class="badge ${allDone ? 'badge-primary' : ''}" data-ex-count="${exIdx}">${doneCount}/${ex.sets.length} ${allDone ? '✓' : ''}</span>
          <span style="color:var(--text-muted);font-size:0.9rem;">${isOpen ? '▲' : '▼'}</span>
        </div>
      </button>
      ${bodyHtml}
    </article>
  `;
}
