import { TABS } from '../core/constants.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import { openBodyMetricModal } from '../components/modals/body-metric-modal.js';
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
  roundClean,
  toDateInputValue
} from '../utils/format.js';
import {
  computeBodyWeightTrend,
  computeMuscleVolume,
  computePRBoard,
  computeRelativeStrength,
  computeSessionStats,
  computeWeeklyStreak,
  computeWeeklySummary,
  convertWeight,
  estimateOneRepMax,
  isWarmupSet
} from '../utils/workout-math.js';

const PROGRESS_RANGES = [
  { id: '1m', label: '1M', days: 30 },
  { id: '3m', label: '3M', days: 90 },
  { id: '6m', label: '6M', days: 180 },
  { id: '1y', label: '1A', days: 365 },
  { id: 'all', label: 'Tudo', days: null }
];

function renderSessionsSubView(container) {
  const { sessions, settings } = store.state;
  const workouts = store.getWorkouts();
  const summary = computeWeeklySummary(sessions, workouts, settings.unit, store.ui.weekOffset);
  const streak = computeWeeklyStreak(sessions, workouts);
  const rangeLabel = `${formatDateShort(summary.start.toISOString())} – ${formatDateShort(summary.end.toISOString())}`;

  const searchQuery = (store.ui.historySearch || '').trim().toLowerCase();
  const dateFilter = store.ui.historyDateFilter || '';

  const filteredSessions = sessions.filter((s) => {
    if (dateFilter) {
      const dtKey = toDateInputValue(s.finishedAt || s.startedAt);
      if (dtKey !== dateFilter) return false;
    }
    if (searchQuery) {
      const nameMatch = (s.workoutName || '').toLowerCase().includes(searchQuery);
      const exMatch = (s.exercises || []).some((ex) => (ex.name || '').toLowerCase().includes(searchQuery));
      if (!nameMatch && !exMatch) return false;
    }
    return true;
  });

  const sessionsHtml = sessions.length === 0
    ? `
      <div class="empty-state">
        <span class="empty-state-icon">📈</span>
        <h3>Nenhuma sessão registrada ainda</h3>
        <p>Finalize seu primeiro treino para ver o histórico, estatísticas e gráficos de evolução.</p>
        <button type="button" class="btn btn-primary" data-hist-action="go-home">Ir para Hoje</button>
      </div>
    `
    : (filteredSessions.length === 0
      ? `
        <div class="empty-state" style="padding:22px 10px;">
          <span class="empty-state-icon">🔍</span>
          <h3>Nenhuma sessão encontrada</h3>
          <p>Limpe a busca ou o filtro de data para ver todo o histórico.</p>
          <button type="button" class="btn btn-secondary btn-sm" data-hist-action="clear-filters">Limpar filtros</button>
        </div>
      `
      : filteredSessions.map((s) => {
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
      }).join(''));

  return {
    html: `
      <section class="card">
        <div class="section-label">
          <span>Consistência e Streak</span>
          <span class="text-xs text-muted">Meta: ${streak.weeklyTarget} treino(s)/sem</span>
        </div>
        <div class="stat-grid mb-3">
          <div class="stat-box">
            <span class="stat-label">Sequência atual</span>
            <span class="stat-value tabular">🔥 ${streak.currentStreak} sem.</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Recorde seq.</span>
            <span class="stat-value tabular">${streak.bestStreak} sem.</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Neste mês</span>
            <span class="stat-value tabular">${streak.monthSessionsCount} treino(s)</span>
          </div>
        </div>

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
          <span>Calendário mensal</span>
          ${dateFilter ? `<button type="button" class="btn btn-ghost btn-sm" data-hist-action="clear-date" style="min-height:36px;padding:4px 8px;">✕ ${esc(dateFilter)}</button>` : '<span class="text-xs text-muted">Toque em um dia para filtrar</span>'}
        </div>
        <app-month-calendar id="history-month-cal"></app-month-calendar>
      </section>

      <section class="card">
        <div class="section-label">
          <span>Sessões passadas</span>
          <span>${filteredSessions.length} de ${sessions.length}</span>
        </div>
        ${sessions.length > 0 ? `
          <div class="field" style="margin-bottom:12px;">
            <label for="history-search-input" class="sr-only">Buscar sessões por treino ou exercício</label>
            <input id="history-search-input" type="search" class="input" placeholder="Buscar por treino ou exercício..." value="${esc(store.ui.historySearch || '')}" />
          </div>
        ` : ''}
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
      const cal = container.querySelector('#history-month-cal');
      if (cal) {
        cal.config = {
          sessions,
          monthOffset: store.ui.calendarMonthOffset || 0,
          selectedDate: dateFilter,
          onShiftMonth: (delta) => {
            store.setUI({ calendarMonthOffset: Math.min(0, (store.ui.calendarMonthOffset || 0) + delta) });
          },
          onSelectDate: (dateKey) => {
            store.setUI({ historyDateFilter: store.ui.historyDateFilter === dateKey ? '' : dateKey });
          }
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
      if ((ex.sets || []).some((st) => st.completed && !isWarmupSet(st))) {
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
            <p>Complete e salve pelo menos um treino para visualizar sua curva de carga, 1RM estimado e volume.</p>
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
  const formula = settings.oneRepMaxFormula || 'epley';
  const activeRange = store.ui.progressRange || 'all';
  const rangeDef = PROGRESS_RANGES.find((r) => r.id === activeRange) || PROGRESS_RANGES[4];
  const cutoffMs = rangeDef.days ? Date.now() - rangeDef.days * 86400000 : 0;

  const targetKey = selectedMeta.name.toLowerCase();
  const points = [];

  [...sessions]
    .sort((a, b) => new Date(a.finishedAt || a.startedAt) - new Date(b.finishedAt || b.startedAt))
    .forEach((sess) => {
      const dt = sess.finishedAt || sess.startedAt;
      if (cutoffMs && new Date(dt).getTime() < cutoffMs) return;

      const ex = (sess.exercises || []).find((e) => (e.name || '').trim().toLowerCase() === targetKey);
      if (!ex) return;
      const completed = (ex.sets || []).filter((st) => st.completed && !isWarmupSet(st));
      if (!completed.length) return;

      const sessUnit = sess.unit || 'kg';

      if (ex.type === 'timed') {
        const durations = completed.map((st) => Number(st.duration) || 0);
        points.push({
          label: formatDateShort(dt),
          fullDate: formatDateFull(dt),
          maxMetric: Math.max(...durations),
          totalMetric: roundClean(durations.reduce((a, b) => a + b, 0)),
          est1RM: 0,
          isPR: completed.some((st) => st.prDuration),
          setsText: completed.map((st) => formatExerciseDuration(st.duration, ex.durationUnit)).join(', ')
        });
      } else {
        const weights = completed.map((st) => convertWeight(st.weight, sessUnit, unit));
        const vol = completed.reduce((acc, st, i) => acc + weights[i] * (Number(st.reps) || 0), 0);
        const est1RM = Math.max(0, ...completed.map((st, i) => estimateOneRepMax(weights[i], st.reps, formula)));
        points.push({
          label: formatDateShort(dt),
          fullDate: formatDateFull(dt),
          maxMetric: Math.max(...weights),
          totalMetric: Math.round(vol),
          est1RM,
          isPR: completed.some((st) => st.prWeight || st.prReps || st.pr1RM),
          setsText: completed.map((st, i) => (weights[i] > 0 ? `${formatNumber(weights[i])} ${unit} × ${st.reps}` : `${st.reps} reps`)).join(', ')
        });
      }
    });

  const isTimed = selectedMeta.type === 'timed';
  const durUnit = selectedMeta.durationUnit || 's';
  const bestMax = points.length ? Math.max(...points.map((p) => p.maxMetric)) : 0;
  const bestTotal = points.length ? Math.max(...points.map((p) => p.totalMetric)) : 0;
  const best1RM = points.length ? Math.max(...points.map((p) => p.est1RM || 0)) : 0;
  const bodyTrend = computeBodyWeightTrend(store.state.bodyMetrics || [], unit);
  const relStrength = !isTimed && best1RM > 0 && bodyTrend.latestWeight > 0
    ? computeRelativeStrength(best1RM, bodyTrend.latestWeight)
    : 0;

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

        <div class="filter-chips-row" role="group" aria-label="Janela de tempo do gráfico">
          ${PROGRESS_RANGES.map((r) => `
            <button type="button" class="filter-chip ${activeRange === r.id ? 'active' : ''}" data-hist-action="progress-range" data-val="${r.id}">
              ${esc(r.label)}
            </button>
          `).join('')}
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
          <span class="stat-label">${isTimed ? 'Maior total' : `1RM (${formula === 'brzycki' ? 'Brzycki' : 'Epley'})`}</span>
          <span class="stat-value tabular">${isTimed ? `${formatNumber(bestTotal, 1)} ${esc(durUnit)}` : (best1RM > 0 ? `${formatNumber(best1RM, 1)} ${esc(unit)}` : '—')}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">${isTimed ? 'Sessões' : 'Maior volume'}</span>
          <span class="stat-value tabular">${isTimed ? points.length : esc(formatVolume(bestTotal, unit))}</span>
        </div>
      </div>

      ${relStrength > 0 ? `
        <div class="last-time-box mb-3" style="margin-top:0;">
          <strong>Força relativa:</strong> ${formatNumber(relStrength, 2)}× peso corporal
          <span class="text-xs text-muted">(1RM ${formatNumber(best1RM, 1)} ${esc(unit)} ÷ ${formatNumber(bodyTrend.latestWeight, 1)} ${esc(unit)})</span>
        </div>
      ` : ''}

      ${!isTimed && best1RM > 0 ? '<app-line-chart id="chart-1rm-metric"></app-line-chart>' : ''}
      <app-line-chart id="chart-max-metric"></app-line-chart>
      <app-line-chart id="chart-total-metric"></app-line-chart>

      <section class="card">
        <div class="section-label">
          <span>Histórico deste exercício</span>
          <span>${points.length} sessão(ões)</span>
        </div>
        ${points.length === 0 ? '<div class="text-sm text-muted">Nenhuma sessão dentro da janela selecionada.</div>' : [...points].reverse().map((p) => `
          <div class="workout-list-item">
            <div class="workout-list-info">
              <div class="workout-list-title">${esc(p.fullDate)}${p.isPR ? ' 🏆' : ''}</div>
              <div class="workout-list-meta">${esc(p.setsText)}</div>
            </div>
            <span class="badge badge-primary tabular">${isTimed ? `${formatNumber(p.maxMetric, 1)} ${esc(durUnit)}` : (p.est1RM > 0 ? `1RM ${formatNumber(p.est1RM, 1)}` : esc(formatVolume(p.totalMetric, unit)))}</span>
          </div>
        `).join('')}
      </section>
    `,
    afterMount() {
      const ormChart = container.querySelector('#chart-1rm-metric');
      const maxChart = container.querySelector('#chart-max-metric');
      const volChart = container.querySelector('#chart-total-metric');
      if (ormChart && !isTimed && best1RM > 0) {
        ormChart.config = {
          title: `1RM estimado (${unit})`,
          points: points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.est1RM, isPR: p.isPR })),
          color: '#fafafa',
          unit,
          chartId: 'orm'
        };
      }
      if (maxChart) {
        maxChart.config = {
          title: isTimed ? `Maior duração (${durUnit})` : `Maior carga (${unit})`,
          points: points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.maxMetric, isPR: p.isPR })),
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

function renderRecordsSubView() {
  const { sessions, settings, exerciseLibrary } = store.state;
  const unit = settings.unit;
  const formula = settings.oneRepMaxFormula || 'epley';
  const board = computePRBoard(sessions, {
    displayUnit: unit,
    formula,
    resolveMeta: (ex) => resolveExerciseMetadata(ex, exerciseLibrary)
  });

  if (!board.length) {
    return {
      html: `
        <section class="card">
          <div class="empty-state">
            <span class="empty-state-icon">🏆</span>
            <h3>Quadro de recordes vazio</h3>
            <p>Finalize treinos para montar automaticamente seu painel de recordes pessoais (PRs e Rep Maxes).</p>
          </div>
        </section>
      `,
      afterMount() {}
    };
  }

  const muscleIds = Array.from(new Set(board.map((r) => r.primaryMuscle).filter(Boolean)))
    .sort((a, b) => getMuscleLabel(a).localeCompare(getMuscleLabel(b), 'pt-BR'));
  const activeFilter = store.ui.prMuscleFilter || 'all';
  const visible = activeFilter === 'all'
    ? board
    : board.filter((r) => r.primaryMuscle === activeFilter);

  return {
    html: `
      <section class="card">
        <div class="section-label">
          <span>Quadro de Recordes (PRs)</span>
          <span class="badge badge-gold tabular">🏆 ${visible.length} exercício(s)</span>
        </div>
        <div class="filter-chips-row" role="group" aria-label="Filtrar recordes por músculo">
          <button type="button" class="filter-chip ${activeFilter === 'all' ? 'active' : ''}" data-hist-action="pr-muscle" data-val="all">Todos</button>
          ${muscleIds.map((m) => `
            <button type="button" class="filter-chip ${activeFilter === m ? 'active' : ''}" data-hist-action="pr-muscle" data-val="${esc(m)}">
              ${esc(getMuscleLabel(m))}
            </button>
          `).join('')}
        </div>

        <div class="pr-board-list">
          ${visible.map((rec) => {
            const rmEntries = Object.entries(rec.repMaxes || {});
            return `
              <div class="pr-board-item">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
                  <div style="min-width:0;">
                    <div style="font-weight:800;font-size:0.96rem;">${esc(rec.name)}</div>
                    <div class="text-xs text-muted">${rec.primaryMuscle ? `${esc(getMuscleLabel(rec.primaryMuscle))} · ` : ''}${rec.sessionsCount} sessão(ões)</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" data-hist-action="jump-progress" data-name="${esc(rec.name)}">
                    📈 Gráfico
                  </button>
                </div>

                ${rec.type === 'timed' ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    <span class="badge badge-gold tabular">🏆 Melhor tempo: ${formatNumber(rec.bestDuration, 1)} ${esc(rec.durationUnit)}</span>
                    ${rec.bestDurationDate ? `<span class="badge">${esc(formatDateShort(rec.bestDurationDate))}</span>` : ''}
                  </div>
                ` : `
                  <div class="stat-grid mb-2">
                    <div class="stat-box">
                      <span class="stat-label">Maior carga</span>
                      <span class="stat-value tabular" style="font-size:0.95rem;">${formatNumber(rec.bestWeight, 1)} ${esc(unit)}</span>
                      <span class="text-xs text-muted">${rec.bestWeightReps} reps${rec.bestWeightDate ? ` · ${esc(formatDateShort(rec.bestWeightDate))}` : ''}</span>
                    </div>
                    <div class="stat-box">
                      <span class="stat-label">Melhor 1RM</span>
                      <span class="stat-value tabular" style="font-size:0.95rem;color:var(--gold);">${rec.best1RM > 0 ? `${formatNumber(rec.best1RM, 1)} ${esc(unit)}` : '—'}</span>
                      <span class="text-xs text-muted">${rec.best1RMDate ? esc(formatDateShort(rec.best1RMDate)) : ''}</span>
                    </div>
                    <div class="stat-box">
                      <span class="stat-label">Melhor vol.</span>
                      <span class="stat-value tabular" style="font-size:0.95rem;">${esc(formatVolume(rec.bestVolume, unit))}</span>
                      <span class="text-xs text-muted">${rec.bestVolumeDate ? esc(formatDateShort(rec.bestVolumeDate)) : ''}</span>
                    </div>
                  </div>
                  ${rmEntries.length > 0 ? `
                    <div style="display:flex;flex-wrap:wrap;gap:6px;">
                      ${rmEntries.map(([rm, w]) => `
                        <span class="badge tabular">${esc(rm)}RM: ${formatNumber(w, 1)} ${esc(unit)}</span>
                      `).join('')}
                    </div>
                  ` : ''}
                `}
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `,
    afterMount() {}
  };
}

function renderBodySubView(container) {
  const { bodyMetrics = [], settings } = store.state;
  const unit = settings.unit;
  const trend = computeBodyWeightTrend(bodyMetrics, unit);
  const sortedDesc = [...bodyMetrics].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const deltaText = trend.delta30d === null
    ? '—'
    : `${trend.delta30d > 0 ? '+' : ''}${formatNumber(trend.delta30d, 1)} ${unit}`;

  return {
    html: `
      <section class="card">
        <div class="section-label">
          <span>Peso corporal e biometria</span>
          <button type="button" class="btn btn-primary btn-sm" data-hist-action="add-body-metric">+ Registrar</button>
        </div>

        ${trend.points.length === 0 ? `
          <div class="empty-state" style="padding:20px 10px;">
            <span class="empty-state-icon">⚖️</span>
            <h3>Nenhuma pesagem registrada</h3>
            <p>Registre seu peso corporal e medidas opcionais para acompanhar a média móvel de 7 dias e calcular sua força relativa.</p>
            <button type="button" class="btn btn-primary" data-hist-action="add-body-metric">+ Registrar primeiro peso</button>
          </div>
        ` : `
          <div class="stat-grid">
            <div class="stat-box">
              <span class="stat-label">Peso atual</span>
              <span class="stat-value tabular">${formatNumber(trend.latestWeight, 1)} ${esc(unit)}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Média 7d</span>
              <span class="stat-value tabular">${formatNumber(trend.latestAvg7d, 1)} ${esc(unit)}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Var. 30d</span>
              <span class="stat-value tabular">${esc(deltaText)}</span>
            </div>
          </div>
        `}
      </section>

      ${trend.points.length > 0 ? `
        <app-line-chart id="chart-body-weight"></app-line-chart>
        ${trend.points.length >= 2 ? '<app-line-chart id="chart-body-avg7d"></app-line-chart>' : ''}

        <section class="card">
          <div class="section-label">
            <span>Registros salvos</span>
            <span>${sortedDesc.length} medição(ões)</span>
          </div>
          ${sortedDesc.map((m) => {
            const wDisp = convertWeight(m.weight, m.unit || 'kg', unit);
            const extras = [
              m.bodyFat ? `BF ${formatNumber(m.bodyFat, 1)}%` : '',
              m.waist ? `Cint. ${formatNumber(m.waist, 1)}cm` : '',
              m.chest ? `Peit. ${formatNumber(m.chest, 1)}cm` : '',
              m.arm ? `Braço ${formatNumber(m.arm, 1)}cm` : '',
              m.thigh ? `Coxa ${formatNumber(m.thigh, 1)}cm` : ''
            ].filter(Boolean);
            return `
              <div class="workout-list-item" style="flex-direction:column;align-items:stretch;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div>
                    <div class="workout-list-title tabular">${formatNumber(wDisp, 1)} ${esc(unit)}</div>
                    <div class="workout-list-meta">${esc(m.date)}${m.notes ? ` · ${esc(m.notes)}` : ''}</div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" data-hist-action="edit-body-metric" data-id="${esc(m.id)}">Editar</button>
                    <button type="button" class="btn btn-danger btn-sm" data-hist-action="delete-body-metric" data-id="${esc(m.id)}">Excluir</button>
                  </div>
                </div>
                ${extras.length ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                    ${extras.map((t) => `<span class="badge tabular">${esc(t)}</span>`).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </section>
      ` : ''}
    `,
    afterMount() {
      if (!trend.points.length) return;
      const wChart = container.querySelector('#chart-body-weight');
      if (wChart) {
        wChart.config = {
          title: `Peso corporal (${unit})`,
          points: trend.points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.weight })),
          color: '#e4e4e7',
          unit,
          chartId: 'bw'
        };
      }
      const avgChart = container.querySelector('#chart-body-avg7d');
      if (avgChart && trend.points.length >= 2) {
        avgChart.config = {
          title: `Média móvel 7 dias (${unit})`,
          points: trend.points.map((p) => ({ label: p.label, fullDate: p.fullDate, value: p.avg7d })),
          color: '#a1a1aa',
          unit,
          chartId: 'bw7d'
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
  else if (activeSub === 'records') sub = renderRecordsSubView();
  else if (activeSub === 'body') sub = renderBodySubView(container);
  else sub = renderSessionsSubView(container);

  container.innerHTML = `
    <header class="page-header">
      <div>
        <h1 class="page-title">Histórico e Evolução</h1>
        <p class="page-subtitle">Consistência, volume muscular, 1RM, recordes e corpo</p>
      </div>
    </header>

    <div class="filter-chips-row history-subtabs" role="tablist" aria-label="Seções de histórico e evolução">
      <button type="button" class="filter-chip ${activeSub === 'sessions' ? 'active' : ''}" data-hist-action="subtab" data-sub="sessions" role="tab" aria-selected="${activeSub === 'sessions'}">
        Sessões (${store.state.sessions.length})
      </button>
      <button type="button" class="filter-chip ${activeSub === 'muscles' ? 'active' : ''}" data-hist-action="subtab" data-sub="muscles" role="tab" aria-selected="${activeSub === 'muscles'}">
        Músculos
      </button>
      <button type="button" class="filter-chip ${activeSub === 'progress' ? 'active' : ''}" data-hist-action="subtab" data-sub="progress" role="tab" aria-selected="${activeSub === 'progress'}">
        Progresso
      </button>
      <button type="button" class="filter-chip ${activeSub === 'records' ? 'active' : ''}" data-hist-action="subtab" data-sub="records" role="tab" aria-selected="${activeSub === 'records'}">
        🏆 Recordes
      </button>
      <button type="button" class="filter-chip ${activeSub === 'body' ? 'active' : ''}" data-hist-action="subtab" data-sub="body" role="tab" aria-selected="${activeSub === 'body'}">
        ⚖️ Corpo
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
    } else if (act === 'progress-range') {
      store.setUI({ progressRange: btn.dataset.val });
    } else if (act === 'pr-muscle') {
      store.setUI({ prMuscleFilter: btn.dataset.val });
    } else if (act === 'jump-progress') {
      store.setUI({ historySubTab: 'progress', selectedProgressExercise: btn.dataset.name });
    } else if (act === 'clear-date') {
      store.setUI({ historyDateFilter: '' });
    } else if (act === 'clear-filters') {
      store.setUI({ historySearch: '', historyDateFilter: '' });
    } else if (act === 'add-body-metric') {
      openBodyMetricModal();
    } else if (act === 'edit-body-metric') {
      openBodyMetricModal(btn.dataset.id);
    } else if (act === 'delete-body-metric') {
      const m = (store.state.bodyMetrics || []).find((item) => item.id === btn.dataset.id);
      if (!m) return;
      getModal().confirm({
        title: 'Excluir registro corporal?',
        message: `Remover medição de ${m.date} (${formatNumber(m.weight, 1)} ${m.unit || 'kg'})?`,
        confirmText: 'Excluir',
        danger: true,
        onConfirm: () => {
          store.state.bodyMetrics = (store.state.bodyMetrics || []).filter((item) => item.id !== m.id);
          showToast('Medição removida.');
          store.persist({ render: true });
        }
      });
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

  let searchTimer = null;
  const onInput = (e) => {
    if (e.target.id === 'history-search-input') {
      store.ui.historySearch = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        const val = store.ui.historySearch;
        const selStart = e.target.selectionStart;
        store.notify('ui');
        const nextInp = container.querySelector('#history-search-input');
        if (nextInp) {
          nextInp.value = val;
          nextInp.focus();
          if (typeof selStart === 'number') {
            try {
              nextInp.setSelectionRange(selStart, selStart);
            } catch {}
          }
        }
      }, 180);
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('change', onChange);
  container.addEventListener('input', onInput);
  return () => {
    clearTimeout(searchTimer);
    container.removeEventListener('click', onClick);
    container.removeEventListener('change', onChange);
    container.removeEventListener('input', onInput);
  };
}
