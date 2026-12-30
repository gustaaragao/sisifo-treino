import { TABS } from '../core/constants.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import { openExerciseDetailModal } from '../components/modals/exercise-detail-modal.js';
import { openSessionDetailsModal } from '../components/modals/session-details-modal.js';
import { openSessionEditModal } from '../components/modals/session-edit-modal.js';
import { showToast } from '../components/toast-stack.js';
import { getMuscleLabel, resolveExerciseMetadata } from '../utils/catalog-query.js';
import {
  esc,
  formatDateFull,
  formatDateShort,
  formatDurationHuman,
  formatExerciseDuration,
  formatNumber,
  formatTimeHM,
  formatVolume,
  roundClean
} from '../utils/format.js';
import {
  computeMuscleVolume,
  computeSessionStats,
  computeWeeklySummary,
  convertWeight
} from '../utils/workout-math.js';

function renderSessionsSubView(container) {
  const { sessions, settings } = store.state;
  const workouts = store.getWorkouts();
  const summary = computeWeeklySummary(sessions, workouts, settings.unit, store.ui.weekOffset);
  const rangeLabel = `${formatDateShort(summary.start.toISOString())} – ${formatDateShort(summary.end.toISOString())}`;

  const sessionsHtml = sessions.length === 0
    ? `
      <div class="empty-state">
        <span class="empty-state-icon">📈</span>
        <h3>Nenhuma sessão registrada ainda</h3>
        <p>Finalize seu primeiro treino para ver o histórico, estatísticas e gráficos de evolução.</p>
        <button type="button" class="btn btn-primary" data-hist-action="go-home">Ir para Hoje</button>
      </div>
    `
    : sessions.map((s) => {
        const stats = computeSessionStats(s, settings.unit);
        return `
          <div class="workout-list-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div style="min-width:0;">
                <div class="workout-list-title">${esc(s.workoutName)}</div>
                <div class="workout-list-meta">${esc(formatDateFull(s.finishedAt || s.startedAt))} · ${esc(formatTimeHM(s.finishedAt || s.startedAt))}</div>
              </div>
              ${stats.prCount > 0 ? `<span class="badge badge-gold">🏆 ${stats.prCount} PR</span>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
              <span class="badge tabular">⏱ ${esc(formatDurationHuman(s.durationSeconds))}</span>
              <span class="badge tabular">✓ ${stats.completedSets}/${stats.totalSets} séries</span>
              <span class="badge badge-primary tabular">🏋 ${esc(formatVolume(stats.totalVolume, settings.unit))}</span>
            </div>
            <div class="btn-row mt-2">
              <button type="button" class="btn btn-secondary btn-sm" data-hist-action="view" data-id="${esc(s.id)}">Detalhes</button>
              <button type="button" class="btn btn-secondary btn-sm" data-hist-action="edit" data-id="${esc(s.id)}">Editar</button>
              <button type="button" class="btn btn-danger btn-sm" data-hist-action="delete" data-id="${esc(s.id)}">Excluir</button>
            </div>
          </div>
        `;
      }).join('');

  return {
    html: `
      <section class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn-icon" data-hist-action="week-shift" data-delta="-1" aria-label="Semana anterior">←</button>
          <div style="text-align:center;">
            <div style="font-weight:800;font-size:0.95rem;">${store.ui.weekOffset === 0 ? 'Semana atual' : 'Resumo semanal'}</div>
            <div class="text-xs text-muted">${esc(rangeLabel)}</div>
          </div>
          <button type="button" class="btn-icon" data-hist-action="week-shift" data-delta="1" ${store.ui.weekOffset >= 0 ? 'disabled' : ''} aria-label="Próxima semana">→</button>
        </div>
        <div class="stat-grid">
          <div class="stat-box">
            <span class="stat-label">Feitos / Plan.</span>
            <span class="stat-value tabular">${summary.doneCount} / ${summary.plannedCount}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Volume semana</span>
            <span class="stat-value tabular">${esc(formatVolume(summary.totalVolume, settings.unit))}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Total sessões</span>
            <span class="stat-value tabular">${sessions.length}</span>
          </div>
        </div>
        <app-week-strip id="history-week-strip"></app-week-strip>
      </section>

      <section class="card">
        <div class="section-label">
          <span>Sessões passadas</span>
          <span>${sessions.length} registro(s)</span>
        </div>
        ${sessionsHtml}
      </section>
    `,
    afterMount() {
      const strip = container.querySelector('#history-week-strip');
      if (strip) {
        strip.data = {
          plannedDays: summary.plannedDays,
          doneDays: summary.doneDays,
          highlightToday: store.ui.weekOffset === 0
        };
      }
    }
  };
}

function renderProgressSubView(container) {
  const { sessions, settings } = store.state;
  const exNamesMap = new Map();

  for (const sess of sessions) {
    for (const ex of sess.exercises || []) {
      if ((ex.sets || []).some((st) => st.completed)) {
        const key = (ex.name || '').trim().toLowerCase();
        if (key && !exNamesMap.has(key)) {
          exNamesMap.set(key, { name: ex.name.trim(), type: ex.type, durationUnit: ex.durationUnit });
        }
      }
    }
  }

  const available = Array.from(exNamesMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  if (!available.length) {
    return {
      html: `
        <section class="card">
          <div class="empty-state">
            <span class="empty-state-icon">📊</span>
            <h3>Sem dados para gráficos ainda</h3>
            <p>Complete e salve pelo menos um treino para visualizar sua curva de carga e volume.</p>
          </div>
        </section>
      `,
      afterMount() {}
    };
  }

  if (!store.ui.selectedProgressExercise || !available.some((e) => e.name === store.ui.selectedProgressExercise)) {
    store.ui.selectedProgressExercise = available[0].name;
  }

  const selectedMeta = available.find((e) => e.name === store.ui.selectedProgressExercise);
  const unit = settings.unit;
  const targetKey = selectedMeta.name.toLowerCase();
  const points = [];

  [...sessions]
    .sort((a, b) => new Date(a.finishedAt || a.startedAt) - new Date(b.finishedAt || b.startedAt))
    .forEach((sess) => {
      const ex = (sess.exercises || []).find((e) => (e.name || '').trim().toLowerCase() === targetKey);
      if (!ex) return;
      const completed = (ex.sets || []).filter((st) => st.completed);
      if (!completed.length) return;

      const dt = sess.finishedAt || sess.startedAt;
      const sessUnit = sess.unit || 'kg';

      if (ex.type === 'timed') {
        const durations = completed.map((st) => Number(st.duration) || 0);
        points.push({
          label: formatDateShort(dt),
          fullDate: formatDateFull(dt),
          maxMetric: Math.max(...durations),
          totalMetric: roundClean(durations.reduce((a, b) => a + b, 0)),
          setsText: completed.map((st) => formatExerciseDuration(st.duration, ex.durationUnit)).join(', ')
        });
      } else {
        const weights = completed.map((st) => convertWeight(st.weight, sessUnit, unit));
        const vol = completed.reduce((acc, st, i) => acc + weights[i] * (Number(st.reps) || 0), 0);
        points.push({
          label: formatDateShort(dt),
          fullDate: formatDateFull(dt),
          maxMetric: Math.max(...weights),
          totalMetric: Math.round(vol),
          setsText: completed.map((st, i) => (weights[i] > 0 ? `${formatNumber(weights[i])} ${unit} × ${st.reps}` : `${st.reps} reps`)).join(', ')
        });
      }
    });

  const isTimed = selectedMeta.type === 'timed';
  const durUnit = selectedMeta.durationUnit || 's';
  const bestMax = points.length ? Math.max(...points.map((p) => p.maxMetric)) : 0;
  const bestTotal = points.length ? Math.max(...points.map((p) => p.totalMetric)) : 0;

  const grouped = new Map();
  for (const item of available) {
    const resolved = resolveExerciseMetadata(item, store.state.exerciseLibrary);
    const groupLabel = getMuscleLabel(resolved.primaryMuscle) || 'Outros';
    if (!grouped.has(groupLabel)) grouped.set(groupLabel, []);
    grouped.get(groupLabel).push(item);
  }
  const sortedGroups = Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));

  return {
    html: `
      <section class="card">
        <div class="field" style="margin-bottom:10px;">
          <label for="progress-ex-select">Selecionar exercício</label>
          <select id="progress-ex-select" class="select">
            ${sortedGroups.map(([groupLabel, items]) => `
              <optgroup label="${esc(groupLabel)}">
                ${items.map((e) => `
                  <option value="${esc(e.name)}" ${e.name === selectedMeta.name ? 'selected' : ''}>${esc(e.name)}</option>
                `).join('')}
              </optgroup>
            `).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-hist-action="exercise-guide" data-name="${esc(selectedMeta.name)}">
          ⓘ Ver guia visual, mapa muscular e instruções
        </button>
      </section>

      <div class="stat-grid mb-3">
        <div class="stat-box">
          <span class="stat-label">${isTimed ? 'Recorde tempo' : 'Maior carga'}</span>
          <span class="stat-value tabular" style="color:var(--gold);">🏆 ${formatNumber(bestMax, 1)} ${esc(isTimed ? durUnit : unit)}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">${isTimed ? 'Maior total' : 'Maior volume'}</span>
          <span class="stat-value tabular">${isTimed ? `${formatNumber(bestTotal, 1)} ${esc(durUnit)}` : esc(formatVolume(bestTotal, unit))}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Sessões</span>
          <span class="stat-value tabular">${points.length}</span>
        </div>
      </div>

      <app-line-chart id="chart-max-metric"></app-line-chart>
      <app-line-chart id="chart-total-metric"></app-line-chart>

      <section class="card">
        <div class="section-label"><span>Histórico deste exercício</span></div>
        ${[...points].reverse().map((p) => `
          <div class="workout-list-item">
            <div class="workout-list-info">
              <div class="workout-list-title">${esc(p.fullDate)}</div>
              <div class="workout-list-meta">${esc(p.setsText)}</div>
            </div>
            <span class="badge badge-primary tabular">${isTimed ? `${formatNumber(p.maxMetric, 1)} ${esc(durUnit)}` : esc(formatVolume(p.totalMetric, unit))}</span>
          </div>
        `).join('')}
      </section>
    `,
    afterMount() {
      const maxChart = container.querySelector('#chart-max-metric');
      const volChart = container.querySelector('#chart-total-metric');
      if (maxChart) {
        maxChart.config = {
          title: isTimed ? `Maior duração (${durUnit})` : `Maior carga (${unit})`,
          points: points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.maxMetric })),
          color: '#e4e4e7',
          unit: isTimed ? durUnit : unit,
          chartId: 'max'
        };
      }
      if (volChart) {
        volChart.config = {
          title: isTimed ? `Duração total (${durUnit})` : `Volume total da sessão (${unit})`,
          points: points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.totalMetric })),
          color: '#8c8c96',
          unit: isTimed ? durUnit : unit,
          chartId: 'vol'
        };
      }
    }
  };
}

function renderMusclesSubView(container) {
  const { sessions, settings, exerciseLibrary } = store.state;
  const period = store.ui.musclePeriod || 'week';
  const mode = store.ui.muscleMode || 'effective';
  const selectedMuscleId = store.ui.selectedMuscleId || '';

  const report = computeMuscleVolume(sessions, {
    resolveMeta: (ex) => resolveExerciseMetadata(ex, exerciseLibrary),
    displayUnit: settings.unit,
    mode,
    period,
    weekOffset: store.ui.weekOffset
  });

  const maxSets = report.groups.length ? Math.max(...report.groups.map((g) => g.sets), 1) : 1;
  const selectedGroup = report.groups.find((g) => g.muscleId === selectedMuscleId) || null;

  const periodLabels = [
    { id: 'week', label: 'Semana' },
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: 'all', label: 'Tudo' }
  ];

  const detailCardHtml = selectedMuscleId
    ? (selectedGroup
      ? `
        <section class="card muscle-detail-card">
          <div class="section-label">
            <span>${esc(getMuscleLabel(selectedGroup.muscleId))}</span>
            <span class="badge badge-primary tabular">${formatNumber(selectedGroup.sets, 1)} séries</span>
          </div>
          <div class="text-xs text-muted mb-2">
            Diretas: ${formatNumber(selectedGroup.directSets, 1)} · Efetivas (1x/0,5x): ${formatNumber(selectedGroup.effectiveSets, 1)} · Volume: ${esc(formatVolume(selectedGroup.volume, settings.unit))}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${selectedGroup.exercises.map((ex) => `
              <span class="badge tabular">${esc(ex.name)} · ${formatNumber(ex.sets, 1)}s</span>
            `).join('')}
          </div>
        </section>
      `
      : `
        <section class="card muscle-detail-card">
          <div class="section-label">
            <span>${esc(getMuscleLabel(selectedMuscleId))}</span>
            <span class="badge">0 séries</span>
          </div>
          <p class="text-xs text-muted" style="margin:0;">Nenhuma série válida registrada para este grupo muscular no período selecionado.</p>
        </section>
      `)
    : '';

  return {
    html: `
      <section class="card">
        <div class="filter-chips-row" role="group" aria-label="Período do volume muscular">
          ${periodLabels.map((p) => `
            <button type="button" class="filter-chip ${period === p.id ? 'active' : ''}" data-hist-action="muscle-period" data-val="${p.id}">
              ${esc(p.label)}
            </button>
          `).join('')}
        </div>

        <div class="segmented" style="margin-bottom:12px;">
          <button type="button" class="segmented-btn ${mode === 'effective' ? 'active' : ''}" data-hist-action="muscle-mode" data-val="effective">
            Efetivas (1× / 0,5×)
          </button>
          <button type="button" class="segmented-btn ${mode === 'direct' ? 'active' : ''}" data-hist-action="muscle-mode" data-val="direct">
            Diretas (1×)
          </button>
        </div>

        <div class="stat-grid mb-3">
          <div class="stat-box">
            <span class="stat-label">Séries válidas</span>
            <span class="stat-value tabular">${report.totalValidSets}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Grupos ativos</span>
            <span class="stat-value tabular">${report.groups.length}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Sessões</span>
            <span class="stat-value tabular">${report.totalSessions}</span>
          </div>
        </div>

        <app-muscle-map id="history-muscle-heatmap"></app-muscle-map>
        <p class="text-xs text-muted mt-2" style="text-align:center;margin-bottom:0;">
          Toque em qualquer músculo no mapa ou na lista abaixo para ver os exercícios.
        </p>
      </section>

      ${detailCardHtml}

      <section class="card">
        <div class="section-label">
          <span>Distribuição por grupo muscular</span>
          <span>${mode === 'effective' ? 'Séries efetivas' : 'Séries diretas'}</span>
        </div>
        ${report.groups.length === 0 ? `
          <div class="empty-state" style="padding:22px 10px;">
            <span class="empty-state-icon">🧬</span>
            <h3>Sem séries válidas neste período</h3>
            <p>Finalize treinos para visualizar o mapa de calor e o equilíbrio de volume semanal.</p>
          </div>
        ` : `
          <div class="muscle-bars-list">
            ${report.groups.map((g) => {
              const pct = Math.max(6, Math.round((g.sets / maxSets) * 100));
              const isSel = g.muscleId === selectedMuscleId;
              return `
                <button type="button" class="muscle-bar-item ${isSel ? 'selected' : ''}" data-hist-action="select-muscle" data-muscle="${esc(g.muscleId)}">
                  <div class="muscle-bar-top">
                    <span class="muscle-bar-name">${esc(getMuscleLabel(g.muscleId))}</span>
                    <span style="display:flex;align-items:center;gap:6px;">
                      <span class="badge muscle-band-${esc(g.band.key)}">${esc(g.band.label)}</span>
                      <strong class="tabular">${formatNumber(g.sets, 1)} s</strong>
                    </span>
                  </div>
                  <div class="muscle-bar-track">
                    <div class="muscle-bar-fill" style="width:${pct}%;"></div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        `}
      </section>
    `,
    afterMount() {
      const mapEl = container.querySelector('#history-muscle-heatmap');
      if (mapEl) {
        mapEl.heatmap = {
          scores: report.scoreMap,
          selectedMuscle: selectedMuscleId,
          unitLabel: mode === 'effective' ? 'séries ef.' : 'séries',
          onSelect: (muscleId) => {
            store.setUI({ selectedMuscleId: store.ui.selectedMuscleId === muscleId ? '' : muscleId });
          }
        };
      }
    }
  };
}

export function mountHistoryView(container) {
  const activeSub = store.ui.historySubTab || 'sessions';
  let sub;
  if (activeSub === 'muscles') sub = renderMusclesSubView(container);
  else if (activeSub === 'progress') sub = renderProgressSubView(container);
  else sub = renderSessionsSubView(container);

  container.innerHTML = `
    <header class="page-header">
      <div>
        <h1 class="page-title">Histórico e Evolução</h1>
        <p class="page-subtitle">Consistência, volume muscular e progressão</p>
      </div>
    </header>

    <div class="segmented" role="tablist">
      <button type="button" class="segmented-btn ${activeSub === 'sessions' ? 'active' : ''}" data-hist-action="subtab" data-sub="sessions" role="tab" aria-selected="${activeSub === 'sessions'}">
        Sessões (${store.state.sessions.length})
      </button>
      <button type="button" class="segmented-btn ${activeSub === 'muscles' ? 'active' : ''}" data-hist-action="subtab" data-sub="muscles" role="tab" aria-selected="${activeSub === 'muscles'}">
        Músculos
      </button>
      <button type="button" class="segmented-btn ${activeSub === 'progress' ? 'active' : ''}" data-hist-action="subtab" data-sub="progress" role="tab" aria-selected="${activeSub === 'progress'}">
        Progresso
      </button>
    </div>

    ${sub.html}
  `;

  sub.afterMount();

  const onClick = (e) => {
    const btn = e.target.closest('[data-hist-action]');
    if (!btn) return;
    const act = btn.dataset.histAction;

    if (act === 'subtab') {
      store.setUI({ historySubTab: btn.dataset.sub });
    } else if (act === 'muscle-period') {
      store.setUI({ musclePeriod: btn.dataset.val });
    } else if (act === 'muscle-mode') {
      store.setUI({ muscleMode: btn.dataset.val });
    } else if (act === 'select-muscle') {
      const m = btn.dataset.muscle;
      store.setUI({ selectedMuscleId: store.ui.selectedMuscleId === m ? '' : m });
    } else if (act === 'week-shift') {
      store.setUI({ weekOffset: Math.min(0, store.ui.weekOffset + Number(btn.dataset.delta)) });
    } else if (act === 'go-home') {
      store.setUI({ tab: TABS.HOME });
    } else if (act === 'exercise-guide') {
      if (btn.dataset.name) openExerciseDetailModal(btn.dataset.name, { initialTab: 'howto' });
    } else if (act === 'view') {
      openSessionDetailsModal(btn.dataset.id);
    } else if (act === 'edit') {
      openSessionEditModal(btn.dataset.id);
    } else if (act === 'delete') {
      const sess = store.state.sessions.find((s) => s.id === btn.dataset.id);
      if (!sess) return;
      getModal().confirm({
        title: 'Excluir sessão do histórico?',
        message: `Deseja apagar "${sess.workoutName}" de ${formatDateFull(sess.finishedAt || sess.startedAt)}? Esta ação não pode ser desfeita.`,
        confirmText: 'Excluir sessão',
        danger: true,
        onConfirm: () => {
          store.state.sessions = store.state.sessions.filter((s) => s.id !== sess.id);
          showToast('Sessão excluída.');
          store.persist({ render: true });
        }
      });
    }
  };

  const onChange = (e) => {
    if (e.target.id === 'progress-ex-select') {
      store.setUI({ selectedProgressExercise: e.target.value });
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('change', onChange);
  return () => {
    container.removeEventListener('click', onClick);
    container.removeEventListener('change', onChange);
  };
}
