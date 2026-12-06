import { store } from '../../core/store.js';
import {
  esc,
  formatDateFull,
  formatDurationHuman,
  formatExerciseDuration,
  formatNumber,
  formatTimeHM,
  formatVolume
} from '../../utils/format.js';
import { computeSessionStats, convertWeight } from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';
import { openSessionEditModal } from './session-edit-modal.js';

export function openSessionDetailsModal(sessionId) {
  const modal = getModal();
  const sess = store.state.sessions.find((s) => s.id === sessionId);
  if (!sess) return;

  const unit = store.state.settings.unit;
  const stats = computeSessionStats(sess, unit);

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
      <div class="stat-box"><span class="stat-label">Séries</span><span class="stat-value tabular">${stats.completedSets}/${stats.totalSets}</span></div>
      <div class="stat-box"><span class="stat-label">Volume</span><span class="stat-value tabular">${esc(formatVolume(stats.totalVolume, unit))}</span></div>
    </div>
    ${(sess.exercises || []).map((ex) => `
      <div class="card" style="background:var(--bg-surface);padding:12px;margin-bottom:10px;">
        <div style="font-weight:800;margin-bottom:6px;">${esc(ex.name)}</div>
        ${(ex.sets || []).map((st, idx) => {
          const w = convertWeight(st.weight, sess.unit || 'kg', unit);
          const text = ex.type === 'timed'
            ? formatExerciseDuration(st.duration, ex.durationUnit)
            : (w > 0 ? `${formatNumber(w)} ${unit} × ${st.reps} reps` : `${st.reps} reps`);
          const pr = (st.prWeight || st.prReps || st.prDuration) ? ' 🏆' : '';
          return `
            <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:0.88rem;color:${st.completed ? 'var(--text)' : 'var(--text-subtle)'};">
              <span>Série ${idx + 1}${st.completed ? '' : ' (não concluída)'}</span>
              <span class="tabular" style="font-weight:700;">${esc(text)}${pr}</span>
            </div>
          `;
        }).join('')}
        ${ex.notes ? `<div class="text-xs text-muted mt-2">Obs.: ${esc(ex.notes)}</div>` : ''}
      </div>
    `).join('')}
    <div class="btn-row mt-2">
      <button type="button" class="btn btn-secondary" id="details-edit-btn">Editar sessão</button>
      <button type="button" class="btn btn-primary" data-modal-action="close">Fechar</button>
    </div>
  `;

  modal.open(html, {
    onMount(sheet) {
      sheet.querySelector('#details-edit-btn').addEventListener('click', () => {
        openSessionEditModal(sess.id);
      });
    }
  });
}
