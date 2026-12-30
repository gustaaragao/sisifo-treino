import { store } from '../../core/store.js';
import {
  formatExerciseMetaLine,
  getEquipmentLabel,
  getMuscleLabel,
  resolveExerciseMetadata
} from '../../utils/catalog-query.js';
import {
  esc,
  formatDateFull,
  formatDateShort,
  formatExerciseDuration,
  formatNumber,
  formatVolume,
  roundClean
} from '../../utils/format.js';
import { convertWeight, estimateOneRepMax, isWarmupSet } from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';

function collectExerciseHistory(sessions, exerciseName, displayUnit, formula = 'epley') {
  const key = (exerciseName || '').trim().toLowerCase();
  if (!key) return [];

  const entries = [];
  const sorted = [...(sessions || [])].sort(
    (a, b) => new Date(a.finishedAt || a.startedAt) - new Date(b.finishedAt || b.startedAt)
  );

  for (const sess of sorted) {
    const ex = (sess.exercises || []).find((item) => (item.name || '').trim().toLowerCase() === key);
    if (!ex) continue;
    const completed = (ex.sets || []).filter((st) => st.completed && !isWarmupSet(st));
    if (!completed.length) continue;

    const dt = sess.finishedAt || sess.startedAt;
    const sessUnit = sess.unit || 'kg';

    if (ex.type === 'timed') {
      const durations = completed.map((st) => Number(st.duration) || 0);
      entries.push({
        sessionId: sess.id,
        workoutName: sess.workoutName || 'Treino',
        dateISO: dt,
        label: formatDateShort(dt),
        fullDate: formatDateFull(dt),
        isTimed: true,
        durationUnit: ex.durationUnit || 's',
        maxMetric: Math.max(...durations),
        totalMetric: roundClean(durations.reduce((a, b) => a + b, 0)),
        best1RM: 0,
        sets: completed.map((st) => ({
          text: formatExerciseDuration(st.duration, ex.durationUnit),
          hasPR: Boolean(st.prDuration)
        }))
      });
    } else {
      let maxWeight = 0;
      let best1RM = 0;
      let totalVol = 0;
      const sets = completed.map((st) => {
        const w = convertWeight(st.weight, sessUnit, displayUnit);
        const r = Number(st.reps) || 0;
        if (w > maxWeight) maxWeight = w;
        const est = estimateOneRepMax(w, r, formula);
        if (est > best1RM) best1RM = est;
        totalVol += w * r;
        return {
          text: w > 0 ? `${formatNumber(w)} ${displayUnit} × ${r}` : `${r} reps`,
          hasPR: Boolean(st.prWeight || st.prReps || st.pr1RM)
        };
      });

      entries.push({
        sessionId: sess.id,
        workoutName: sess.workoutName || 'Treino',
        dateISO: dt,
        label: formatDateShort(dt),
        fullDate: formatDateFull(dt),
        isTimed: false,
        durationUnit: 's',
        maxMetric: maxWeight,
        totalMetric: Math.round(totalVol),
        best1RM,
        sets
      });
    }
  }

  return entries;
}

function renderHowToTab(meta) {
  const muscleLabel = getMuscleLabel(meta.primaryMuscle);
  const equipLabel = getEquipmentLabel(meta.equipment);
  const secondaryLabels = (meta.secondaryMuscles || []).map(getMuscleLabel).filter(Boolean);

  const stepsHtml = (meta.instructions || []).length > 0
    ? `
      <div class="detail-section">
        <div class="section-label"><span>Passo a passo</span></div>
        <ol class="instruction-list">
          ${meta.instructions.map((step) => `<li>${esc(step)}</li>`).join('')}
        </ol>
      </div>
    `
    : `
      <div class="detail-section">
        <div class="empty-state" style="padding:18px 12px;">
          <p style="margin:0;">Exercício personalizado sem instruções cadastradas. Use as observações do treino para anotar seus ajustes.</p>
        </div>
      </div>
    `;

  const cuesHtml = (meta.cues || []).length > 0
    ? `
      <div class="detail-section">
        <div class="section-label"><span>Pontos de atenção</span></div>
        <div class="cue-pills">
          ${meta.cues.map((cue) => `<span class="badge badge-primary">✓ ${esc(cue)}</span>`).join('')}
        </div>
      </div>
    `
    : '';

  return `
    <app-exercise-demo id="detail-ex-demo" movement="${esc(meta.movementId || 'generic')}"></app-exercise-demo>

    <div class="detail-meta-badges">
      ${muscleLabel ? `<span class="badge badge-primary">${esc(muscleLabel)}</span>` : ''}
      ${equipLabel ? `<span class="badge">${esc(equipLabel)}</span>` : ''}
      <span class="badge">${meta.type === 'timed' ? `Tempo (${esc(meta.durationUnit)})` : 'Carga e reps'}</span>
      <span class="badge">Descanso ~${Number(meta.defaultRest) || 90}s</span>
    </div>

    ${meta.primaryMuscle ? `
      <div class="detail-section">
        <div class="section-label">
          <span>Mapa muscular</span>
          ${secondaryLabels.length ? `<span class="text-xs text-muted">+${secondaryLabels.length} secundário(s)</span>` : ''}
        </div>
        <app-muscle-map id="detail-muscle-map"></app-muscle-map>
      </div>
    ` : ''}

    ${stepsHtml}
    ${cuesHtml}
  `;
}

function renderSummaryTab(meta, entries, unit) {
  if (!entries.length) {
    return `
      <div class="empty-state" style="padding:28px 14px;">
        <span class="empty-state-icon">📊</span>
        <h3>Sem histórico ainda</h3>
        <p>Complete e salve um treino com "${esc(meta.name)}" para acompanhar seus recordes e evolução.</p>
      </div>
    `;
  }

  const isTimed = meta.type === 'timed';
  const durUnit = meta.durationUnit || 's';
  const bestMax = Math.max(...entries.map((e) => e.maxMetric));
  const bestTotal = Math.max(...entries.map((e) => e.totalMetric));
  const best1RM = Math.max(...entries.map((e) => e.best1RM || 0));

  return `
    <div class="stat-grid mb-3">
      <div class="stat-box">
        <span class="stat-label">${isTimed ? 'Recorde tempo' : 'Maior carga'}</span>
        <span class="stat-value tabular" style="color:var(--gold);">🏆 ${formatNumber(bestMax, 1)} ${esc(isTimed ? durUnit : unit)}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">${isTimed ? 'Maior total' : '1RM estimado'}</span>
        <span class="stat-value tabular">${isTimed ? `${formatNumber(bestTotal, 1)} ${esc(durUnit)}` : (best1RM > 0 ? `${formatNumber(best1RM, 1)} ${esc(unit)}` : '—')}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">${isTimed ? 'Sessões' : 'Melhor volume'}</span>
        <span class="stat-value tabular">${isTimed ? entries.length : esc(formatVolume(bestTotal, unit))}</span>
      </div>
    </div>

    <app-line-chart id="detail-progress-chart"></app-line-chart>
  `;
}

function renderHistoryTab(entries, unit) {
  if (!entries.length) {
    return `
      <div class="empty-state" style="padding:28px 14px;">
        <span class="empty-state-icon">🗓</span>
        <h3>Nenhuma sessão registrada</h3>
        <p>Assim que você concluir séries deste exercício, cada execução aparecerá aqui.</p>
      </div>
    `;
  }

  return `
    <div class="detail-history-list">
      ${[...entries].reverse().map((entry) => `
        <div class="detail-history-item">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <div>
              <div style="font-weight:700;font-size:0.94rem;">${esc(entry.fullDate)}</div>
              <div class="text-xs text-muted">${esc(entry.workoutName)}</div>
            </div>
            <span class="badge badge-primary tabular">
              ${entry.isTimed ? `${formatNumber(entry.totalMetric, 1)} ${esc(entry.durationUnit)}` : esc(formatVolume(entry.totalMetric, unit))}
            </span>
          </div>
          <div class="detail-history-sets">
            ${entry.sets.map((st, idx) => `
              <span class="badge ${st.hasPR ? 'badge-gold' : ''} tabular">
                S${idx + 1}: ${esc(st.text)}${st.hasPR ? ' 🏆' : ''}
              </span>
            `).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

/**
 * Abre o modal de detalhes do exercício em 3 abas inspiradas no Hevy:
 * `Como fazer` | `Resumo / PRs` | `Histórico`.
 */
export function openExerciseDetailModal(exerciseOrName, {
  initialTab = 'howto',
  onBack = null,
  onSelect = null,
  selectLabel = 'Selecionar exercício'
} = {}) {
  const modal = getModal();
  const meta = resolveExerciseMetadata(exerciseOrName, store.state.exerciseLibrary);
  const unit = store.state.settings.unit || 'kg';
  const formula = store.state.settings.oneRepMaxFormula || 'epley';
  const entries = collectExerciseHistory(store.state.sessions, meta.name, unit, formula);
  const subtitle = formatExerciseMetaLine(meta) || (meta.isCustom ? 'Exercício personalizado' : '');

  let activeTab = initialTab;

  const renderModal = () => {
    const tabHtml = activeTab === 'howto'
      ? renderHowToTab(meta)
      : (activeTab === 'summary' ? renderSummaryTab(meta, entries, unit) : renderHistoryTab(entries, unit));

    const html = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          ${onBack ? '<button type="button" class="btn-icon" id="detail-back-btn" aria-label="Voltar para biblioteca">←</button>' : ''}
          <div style="min-width:0;">
            <h2 class="modal-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(meta.name)}</h2>
            ${subtitle ? `<div class="text-xs text-muted">${esc(subtitle)}</div>` : ''}
          </div>
        </div>
        <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
      </div>

      <div class="segmented" role="tablist" style="margin-bottom:12px;">
        <button type="button" class="segmented-btn ${activeTab === 'howto' ? 'active' : ''}" data-detail-tab="howto" role="tab" aria-selected="${activeTab === 'howto'}">Como fazer</button>
        <button type="button" class="segmented-btn ${activeTab === 'summary' ? 'active' : ''}" data-detail-tab="summary" role="tab" aria-selected="${activeTab === 'summary'}">Resumo</button>
        <button type="button" class="segmented-btn ${activeTab === 'history' ? 'active' : ''}" data-detail-tab="history" role="tab" aria-selected="${activeTab === 'history'}">Histórico (${entries.length})</button>
      </div>

      <div id="detail-tab-body">${tabHtml}</div>

      ${onSelect ? `
        <div class="btn-row mt-3">
          ${onBack ? '<button type="button" class="btn btn-secondary" id="detail-back-footer-btn">Voltar</button>' : '<button type="button" class="btn btn-secondary" data-modal-action="close">Fechar</button>'}
          <button type="button" class="btn btn-primary" id="detail-select-btn">${esc(selectLabel)}</button>
        </div>
      ` : ''}
    `;

    modal.open(html, {
      onMount(sheet) {
        if (activeTab === 'howto') {
          const demo = sheet.querySelector('#detail-ex-demo');
          if (demo) demo.movement = meta.movementId || 'generic';
          const map = sheet.querySelector('#detail-muscle-map');
          if (map) {
            map.muscles = {
              primary: meta.primaryMuscle,
              secondary: meta.secondaryMuscles || []
            };
          }
        } else if (activeTab === 'summary' && entries.length) {
          const chart = sheet.querySelector('#detail-progress-chart');
          const isTimed = meta.type === 'timed';
          const durUnit = meta.durationUnit || 's';
          if (chart) {
            chart.config = {
              title: isTimed ? `Evolução — Maior tempo (${durUnit})` : `Evolução — Maior carga (${unit})`,
              points: entries.map((e) => ({ label: e.label, fullDate: e.fullDate, value: e.maxMetric })),
              color: '#e4e4e7',
              unit: isTimed ? durUnit : unit,
              chartId: 'detail-max'
            };
          }
        }

        sheet.querySelectorAll('[data-detail-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeTab = btn.dataset.detailTab;
            renderModal();
          });
        });

        const backBtn = sheet.querySelector('#detail-back-btn');
        const backFooterBtn = sheet.querySelector('#detail-back-footer-btn');
        if (onBack) {
          backBtn?.addEventListener('click', () => onBack());
          backFooterBtn?.addEventListener('click', () => onBack());
        }

        const selectBtn = sheet.querySelector('#detail-select-btn');
        if (selectBtn && onSelect) {
          selectBtn.addEventListener('click', () => {
            modal.close();
            onSelect(meta);
          });
        }
      }
    });
  };

  renderModal();
}
