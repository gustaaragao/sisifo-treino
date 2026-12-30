import { SET_TYPE_META } from '../../core/constants.js';
import { store } from '../../core/store.js';
import { resolveExerciseMetadata } from '../../utils/catalog-query.js';
import {
  esc,
  formatDateFull,
  formatDateShort,
  formatDurationHuman,
  formatExerciseDuration,
  formatNumber,
  formatTimeHM,
  formatVolume
} from '../../utils/format.js';
import {
  compareWithPreviousSession,
  computeMuscleVolume,
  computeSessionStats,
  convertWeight,
  estimateOneRepMax,
  formatEffortLabel,
  isWarmupSet,
  normalizeSetType
} from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';
import { openSessionEditModal } from './session-edit-modal.js';

export function openSessionDetailsModal(sessionId) {
  const modal = getModal();
  const sess = store.state.sessions.find((s) => s.id === sessionId);
  if (!sess) return;

  const { settings, exerciseLibrary } = store.state;
  const unit = settings.unit;
  const effortScale = settings.effortScale || 'rir';
  const formula = settings.oneRepMaxFormula || 'epley';
  const stats = computeSessionStats(sess, unit);
  const comp = compareWithPreviousSession(store.state.sessions, sess, unit);
  const muscleReport = computeMuscleVolume([sess], {
    resolveMeta: (ex) => resolveExerciseMetadata(ex, exerciseLibrary),
    displayUnit: unit,
    mode: 'effective',
    period: 'all'
  });

  let compHtml = '';
  if (comp) {
    const sign = comp.volumeDelta > 0 ? '+' : '';
    const pctText = comp.volumeDeltaPct !== null
      ? ` (${comp.volumeDeltaPct > 0 ? '+' : ''}${formatNumber(comp.volumeDeltaPct, 1)}%)`
      : '';
    const setsSign = comp.setsDelta > 0 ? '+' : '';
    compHtml = `
      <div class="session-comp-banner mb-3">
        <div class="text-xs text-muted">Comparado ao treino anterior (${esc(formatDateShort(comp.previousDate))})</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
          <span class="badge ${comp.volumeDelta >= 0 ? 'badge-primary' : ''} tabular">Volume: ${sign}${formatNumber(comp.volumeDelta)} ${esc(unit)}${esc(pctText)}</span>
          ${comp.setsDelta !== 0 ? `<span class="badge tabular">Séries: ${setsSign}${comp.setsDelta}</span>` : ''}
        </div>
      </div>
    `;
  }

  const html = `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">${esc(sess.workoutName)}</h2>
        <div class="text-xs text-muted">${esc(formatDateFull(sess.finishedAt || sess.startedAt))} · ${esc(formatTimeHM(sess.finishedAt || sess.startedAt))}</div>
      </div>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <div class="stat-grid mb-3">
      <div class="stat-box"><span class="stat-label">Duração</span><span class="stat-value tabular">${esc(formatDurationHuman(sess.durationSeconds))}</span></div>
      <div class="stat-box"><span class="stat-label">Séries válidas</span><span class="stat-value tabular">${stats.completedSets}/${stats.totalSets}</span></div>
      <div class="stat-box"><span class="stat-label">Volume</span><span class="stat-value tabular">${esc(formatVolume(stats.totalVolume, unit))}</span></div>
    </div>
    ${compHtml}
    ${muscleReport.groups.length > 0 ? `
      <div class="detail-section mb-3">
        <div class="section-label"><span>Músculos trabalhados nesta sessão</span></div>
        <app-muscle-map id="session-detail-muscle-map"></app-muscle-map>
      </div>
    ` : ''}
    ${sess.notes ? `<div class="last-time-box mb-3"><strong>Notas da sessão:</strong> ${esc(sess.notes)}</div>` : ''}
    ${(sess.exercises || []).map((ex) => {
      const best1RM = ex.type === 'timed'
        ? 0
        : Math.max(0, ...(ex.sets || [])
          .filter((st) => st.completed && !isWarmupSet(st))
          .map((st) => estimateOneRepMax(convertWeight(st.weight, sess.unit || 'kg', unit), st.reps, formula)));

      let workingSeq = 0;
      return `
        <div class="card" style="background:var(--bg-surface);padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <div style="font-weight:800;">${esc(ex.name)}</div>
            ${best1RM > 0 ? `<span class="badge tabular" style="padding:2px 8px;font-size:0.72rem;">1RM ~${formatNumber(best1RM, 1)} ${esc(unit)}</span>` : ''}
          </div>
          ${(ex.sets || []).map((st) => {
            const type = normalizeSetType(st.setType);
            if (!isWarmupSet(st)) workingSeq += 1;
            const label = type === 'normal'
              ? `Série ${workingSeq}`
              : `${SET_TYPE_META[type].code} · ${SET_TYPE_META[type].label}`;
            const w = convertWeight(st.weight, sess.unit || 'kg', unit);
            const text = ex.type === 'timed'
              ? formatExerciseDuration(st.duration, ex.durationUnit)
              : (w > 0 ? `${formatNumber(w)} ${unit} × ${st.reps} reps` : `${st.reps} reps`);
            const effort = !isWarmupSet(st) ? formatEffortLabel(st.rir, effortScale) : '';
            const pr = (!isWarmupSet(st) && (st.prWeight || st.prReps || st.prDuration || st.pr1RM)) ? ' · PR' : '';
            return `
              <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;font-size:0.86rem;color:${st.completed ? 'var(--text)' : 'var(--text-subtle)'};">
                <span>${esc(label)}${st.completed ? '' : ' (não concluída)'}</span>
                <span class="tabular" style="font-weight:700;text-align:right;">
                  ${esc(text)}${effort ? ` · <span style="color:var(--text-muted);">${esc(effort)}</span>` : ''}${pr}
                </span>
              </div>
            `;
          }).join('')}
          ${ex.notes ? `<div class="text-xs text-muted mt-2">Obs.: ${esc(ex.notes)}</div>` : ''}
        </div>
      `;
    }).join('')}
    <div class="btn-row mt-2">
      <button type="button" class="btn btn-secondary" id="details-edit-btn">Editar sessão</button>
      <button type="button" class="btn btn-primary" data-modal-action="close">Fechar</button>
    </div>
  `;

  modal.open(html, {
    onMount(sheet) {
      const mapEl = sheet.querySelector('#session-detail-muscle-map');
      if (mapEl && muscleReport.groups.length > 0) {
        mapEl.heatmap = {
          scores: muscleReport.scoreMap,
          unitLabel: 'séries'
        };
      }
      sheet.querySelector('#details-edit-btn').addEventListener('click', () => {
        openSessionEditModal(sess.id);
      });
    }
  });
}
