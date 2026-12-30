import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { LineChart } from '@/components/LineChart';
import {
  BodyMetricModal,
  ExerciseDetailModal,
  SessionDetailsModal,
  SessionEditModal
} from '@/components/modals';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MuscleMap } from '@/components/MuscleMap';
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  SegmentedControl
} from '@/components/ui';
import { WeekStrip } from '@/components/WeekStrip';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type {
  BodyMetricEntry,
  DurationUnit,
  HistorySubTab,
  MuscleMode,
  MusclePeriod,
  ProgressRange,
  WorkoutSession
} from '@/types/models';
import { getMuscleLabel, resolveExerciseMetadata } from '@/utils/catalog-query';
import {
  formatDateFull,
  formatDateShort,
  formatDurationHuman,
  formatExerciseDuration,
  formatNumber,
  formatTimeHM,
  formatVolume,
  roundClean,
  toDateInputValue
} from '@/utils/format';
import { showToast } from '@/utils/toast';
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
} from '@/utils/workout-math';

const SUB_TABS: readonly { id: HistorySubTab; label: string }[] = [
  { id: 'sessions', label: 'Sessões' },
  { id: 'muscles', label: 'Músculos' },
  { id: 'progress', label: 'Progresso' },
  { id: 'records', label: 'Recordes' },
  { id: 'body', label: 'Corpo' }
];

const MUSCLE_PERIODS: readonly { id: MusclePeriod; label: string }[] = [
  { id: 'week', label: 'Semana' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'all', label: 'Tudo' }
];

const PROGRESS_RANGES: readonly { id: ProgressRange; label: string; days: number | null }[] = [
  { id: '1m', label: '1M', days: 30 },
  { id: '3m', label: '3M', days: 90 },
  { id: '6m', label: '6M', days: 180 },
  { id: '1y', label: '1A', days: 365 },
  { id: 'all', label: 'Tudo', days: null }
];

export function HistoryScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const { sessions, bodyMetrics, settings, exerciseLibrary } = snap.state;
  const ui = snap.ui;
  const unit = settings.unit;
  const formula = settings.oneRepMaxFormula || 'epley';
  const activeSubTab: HistorySubTab = ui.historySubTab || 'sessions';

  // Modal states
  const [detailsSession, setDetailsSession] = useState<WorkoutSession | null>(null);
  const [editSession, setEditSession] = useState<WorkoutSession | null>(null);
  const [deleteSessionTarget, setDeleteSessionTarget] = useState<WorkoutSession | null>(null);

  const [progressPickerOpen, setProgressPickerOpen] = useState(false);
  const [guideExerciseName, setGuideExerciseName] = useState<string | null>(null);

  const [bodyModalState, setBodyModalState] = useState<{
    visible: boolean;
    entry?: BodyMetricEntry;
  }>({ visible: false });
  const [deleteBodyTarget, setDeleteBodyTarget] = useState<BodyMetricEntry | null>(null);

  const workouts = store.getWorkouts();

  // ---- SESSIONS data ----
  const weekSummary = useMemo(
    () => computeWeeklySummary(sessions, workouts, unit, ui.weekOffset || 0),
    [sessions, workouts, unit, ui.weekOffset]
  );

  const streak = useMemo(
    () => computeWeeklyStreak(sessions, workouts),
    [sessions, workouts]
  );

  const filteredSessions = useMemo(() => {
    const search = (ui.historySearch || '').trim().toLowerCase();
    const dateFilter = ui.historyDateFilter || '';
    return [...sessions]
      .filter((sess) => {
        if (dateFilter) {
          const dStr = toDateInputValue(sess.finishedAt || sess.startedAt);
          if (dStr !== dateFilter) return false;
        }
        if (search) {
          const inName = (sess.workoutName || '').toLowerCase().includes(search);
          const inEx = (sess.exercises || []).some((e) => (e.name || '').toLowerCase().includes(search));
          const inNotes = (sess.notes || '').toLowerCase().includes(search);
          if (!inName && !inEx && !inNotes) return false;
        }
        return true;
      })
      .sort((a, b) =>
        new Date(b.finishedAt || b.startedAt).getTime() - new Date(a.finishedAt || a.startedAt).getTime()
      );
  }, [sessions, ui.historySearch, ui.historyDateFilter]);

  // ---- MUSCLES data ----
  const muscleReport = useMemo(
    () =>
      computeMuscleVolume(sessions, {
        resolveMeta: (ex) => resolveExerciseMetadata(ex, exerciseLibrary),
        displayUnit: unit,
        mode: ui.muscleMode || 'effective',
        period: ui.musclePeriod || 'week',
        weekOffset: ui.weekOffset || 0
      }),
    [sessions, exerciseLibrary, unit, ui.muscleMode, ui.musclePeriod, ui.weekOffset]
  );

  // ---- PROGRESS data ----
  const availableProgressExercises = useMemo(() => {
    const map = new Map<string, { name: string; type: 'strength' | 'timed'; durationUnit: DurationUnit }>();
    for (const sess of sessions) {
      for (const ex of sess.exercises || []) {
        if ((ex.sets || []).some((st) => st.completed && !isWarmupSet(st))) {
          const key = (ex.name || '').trim().toLowerCase();
          if (key && !map.has(key)) {
            map.set(key, {
              name: ex.name.trim(),
              type: ex.type === 'timed' ? 'timed' : 'strength',
              durationUnit: ex.durationUnit === 'min' ? 'min' : 's'
            });
          }
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [sessions]);

  const groupedProgressExercises = useMemo(() => {
    const grouped = new Map<string, typeof availableProgressExercises>();
    for (const item of availableProgressExercises) {
      const meta = resolveExerciseMetadata(item, exerciseLibrary);
      const label = getMuscleLabel(meta.primaryMuscle) || 'Outros';
      if (!grouped.has(label)) grouped.set(label, []);
      grouped.get(label)!.push(item);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [availableProgressExercises, exerciseLibrary]);

  const selectedProgressMeta = useMemo(() => {
    if (!availableProgressExercises.length) return null;
    const found = availableProgressExercises.find((e) => e.name === ui.selectedProgressExercise);
    return found || availableProgressExercises[0];
  }, [availableProgressExercises, ui.selectedProgressExercise]);

  const progressPoints = useMemo(() => {
    if (!selectedProgressMeta) return [];
    const rangeDef = PROGRESS_RANGES.find((r) => r.id === (ui.progressRange || 'all')) || PROGRESS_RANGES[4];
    const cutoffMs = rangeDef.days ? Date.now() - rangeDef.days * 86400000 : 0;
    const targetKey = selectedProgressMeta.name.toLowerCase();

    const pts: {
      label: string;
      fullDate: string;
      maxMetric: number;
      totalMetric: number;
      est1RM: number;
      isPR: boolean;
      setsText: string;
    }[] = [];

    [...sessions]
      .sort((a, b) => new Date(a.finishedAt || a.startedAt).getTime() - new Date(b.finishedAt || b.startedAt).getTime())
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
          pts.push({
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
          pts.push({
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

    return pts;
  }, [sessions, selectedProgressMeta, ui.progressRange, unit, formula]);

  // ---- RECORDS data ----
  const prBoard = useMemo(
    () =>
      computePRBoard(sessions, {
        displayUnit: unit,
        formula,
        resolveMeta: (ex) => resolveExerciseMetadata(ex, exerciseLibrary)
      }),
    [sessions, unit, formula, exerciseLibrary]
  );

  // ---- BODY data ----
  const bodyTrend = useMemo(
    () => computeBodyWeightTrend(bodyMetrics, unit),
    [bodyMetrics, unit]
  );

  const handleConfirmDeleteSession = (): void => {
    if (!deleteSessionTarget) return;
    store.state.sessions = store.state.sessions.filter((s) => s.id !== deleteSessionTarget.id);
    setDeleteSessionTarget(null);
    store.persist({ render: true });
    showToast('Sessão excluída.');
  };

  const handleConfirmDeleteBody = (): void => {
    if (!deleteBodyTarget) return;
    store.state.bodyMetrics = store.state.bodyMetrics.filter((m) => m.id !== deleteBodyTarget.id);
    setDeleteBodyTarget(null);
    store.persist({ render: true });
    showToast('Registro corporal excluído.');
  };

  const renderSessionsTab = (): React.JSX.Element => {
    const weekLabel = ui.weekOffset === 0
      ? 'Esta semana'
      : `${formatDateShort(weekSummary.start)} – ${formatDateShort(weekSummary.end)}`;

    return (
      <View style={styles.tabStack}>
        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Frequência semanal</Text>
            {streak.currentStreak > 0 ? (
              <Badge label={`Seq. ${streak.currentStreak} sem.`} variant="primary" />
            ) : null}
          </View>
          <View style={styles.weekNavRow}>
            <TouchableOpacity
              style={styles.navArrowBtn}
              onPress={() => store.setUI({ weekOffset: (ui.weekOffset || 0) - 1 })}
              accessibilityRole="button"
              accessibilityLabel="Semana anterior"
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path d="M15 18l-6-6 6-6" stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>
            <View style={styles.weekNavCenter}>
              <Text style={styles.weekNavTitle}>{weekLabel}</Text>
              <Text style={[styles.weekNavMeta, styles.tabular]}>
                {weekSummary.doneCount}/{weekSummary.plannedCount} treinos · {formatVolume(weekSummary.totalVolume, unit)}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.navArrowBtn, (ui.weekOffset || 0) >= 0 && styles.navArrowDisabled]}
              disabled={(ui.weekOffset || 0) >= 0}
              onPress={() => store.setUI({ weekOffset: Math.min(0, (ui.weekOffset || 0) + 1) })}
              accessibilityRole="button"
              accessibilityLabel="Próxima semana"
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 18l6-6-6-6"
                  stroke={(ui.weekOffset || 0) >= 0 ? colors.textSubtle : colors.text}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>
          <WeekStrip
            plannedDays={weekSummary.plannedDays}
            doneDays={weekSummary.doneDays}
            highlightToday={(ui.weekOffset || 0) === 0}
          />
        </Card>

        <Card>
          <MonthCalendar
            sessions={sessions}
            monthOffset={ui.calendarMonthOffset || 0}
            selectedDate={ui.historyDateFilter || ''}
            onShiftMonth={(delta: number) =>
              store.setUI({ calendarMonthOffset: (ui.calendarMonthOffset || 0) + delta })
            }
            onSelectDate={(dateStr: string) =>
              store.setUI({
                historyDateFilter: ui.historyDateFilter === dateStr ? '' : dateStr
              })
            }
          />
          {ui.historyDateFilter ? (
            <View style={styles.dateFilterRow}>
              <Badge label={`Filtro: ${ui.historyDateFilter}`} variant="primary" />
              <Button
                title="Limpar data"
                variant="ghost"
                size="sm"
                onPress={() => store.setUI({ historyDateFilter: '' })}
              />
            </View>
          ) : null}
        </Card>

        <Card>
          <TextInput
            style={styles.searchInput}
            value={ui.historySearch || ''}
            onChangeText={(text) => store.setUI({ historySearch: text })}
            placeholder="Buscar treino, exercício ou nota..."
            placeholderTextColor={colors.textSubtle}
            clearButtonMode="while-editing"
          />

          {filteredSessions.length === 0 ? (
            <EmptyState
              title="Nenhuma sessão encontrada"
              message={
                sessions.length === 0
                  ? 'Finalize seu primeiro treino para acompanhar seu histórico aqui.'
                  : 'Tente limpar a busca ou o filtro de data.'
              }
            />
          ) : (
            <View style={styles.sessionList}>
              {filteredSessions.map((sess) => {
                const st = computeSessionStats(sess, unit);
                const dt = sess.finishedAt || sess.startedAt;
                return (
                  <View key={sess.id} style={styles.sessionCard}>
                    <View style={styles.sessionTop}>
                      <View style={styles.sessionInfo}>
                        <Text style={styles.sessionName}>{sess.workoutName}</Text>
                        <Text style={styles.sessionDate}>
                          {formatDateFull(dt)} · {formatTimeHM(dt)}
                        </Text>
                      </View>
                      {st.prCount > 0 ? (
                        <Badge label={`${st.prCount} PR`} variant="gold" />
                      ) : null}
                    </View>
                    <View style={styles.sessionStatsRow}>
                      <Badge label={formatDurationHuman(sess.durationSeconds)} />
                      <Badge label={`${st.completedSets}/${st.totalSets} séries`} />
                      <Badge label={formatVolume(st.totalVolume, unit)} variant="primary" />
                    </View>
                    <View style={styles.sessionActions}>
                      <Button
                        title="Detalhes"
                        variant="secondary"
                        size="sm"
                        onPress={() => setDetailsSession(sess)}
                      />
                      <Button
                        title="Editar"
                        variant="secondary"
                        size="sm"
                        onPress={() => setEditSession(sess)}
                      />
                      <Button
                        title="Excluir"
                        variant="danger"
                        size="sm"
                        onPress={() => setDeleteSessionTarget(sess)}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      </View>
    );
  };

  const renderMusclesTab = (): React.JSX.Element => {
    const period = ui.musclePeriod || 'week';
    const mode = ui.muscleMode || 'effective';
    const selectedMuscleId = ui.selectedMuscleId || '';
    const maxSets = muscleReport.groups.length
      ? Math.max(...muscleReport.groups.map((g) => g.sets), 1)
      : 1;
    const selectedGroup = muscleReport.groups.find((g) => g.muscleId === selectedMuscleId) || null;

    return (
      <View style={styles.tabStack}>
        <Card>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {MUSCLE_PERIODS.map((p) => {
              const isActive = period === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => store.setUI({ musclePeriod: p.id })}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.segWrap}>
            <SegmentedControl<MuscleMode>
              options={[
                { value: 'effective', label: 'Efetivas (1x / 0,5x)' },
                { value: 'direct', label: 'Diretas (1x)' }
              ]}
              value={mode}
              onChange={(val) => store.setUI({ muscleMode: val })}
            />
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Séries válidas</Text>
              <Text style={[styles.statValue, styles.tabular]}>{muscleReport.totalValidSets}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Grupos ativos</Text>
              <Text style={[styles.statValue, styles.tabular]}>{muscleReport.groups.length}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Sessões</Text>
              <Text style={[styles.statValue, styles.tabular]}>{muscleReport.totalSessions}</Text>
            </View>
          </View>

          <MuscleMap
            heatmapScores={muscleReport.scoreMap}
            selectedMuscle={selectedMuscleId}
            unitLabel="séries"
            onSelectMuscle={(muscleId: string) => {
              store.setUI({ selectedMuscleId: selectedMuscleId === muscleId ? '' : muscleId });
            }}
          />
          <Text style={styles.mapHint}>
            Toque em qualquer músculo no mapa ou na lista abaixo para ver os exercícios.
          </Text>
        </Card>

        {selectedMuscleId ? (
          <Card style={styles.selectedMuscleCard}>
            <View style={styles.sectionLabelRow}>
              <Text style={styles.sectionLabel}>{getMuscleLabel(selectedMuscleId)}</Text>
              <Badge
                label={selectedGroup ? `${formatNumber(selectedGroup.sets, 1)} séries` : '0 séries'}
                variant={selectedGroup ? 'primary' : 'default'}
              />
            </View>
            {selectedGroup ? (
              <>
                <Text style={[styles.mutedText, styles.tabular]}>
                  Diretas: {formatNumber(selectedGroup.directSets, 1)} · Efetivas (1x/0,5x):{' '}
                  {formatNumber(selectedGroup.effectiveSets, 1)} · Volume:{' '}
                  {formatVolume(selectedGroup.volume, unit)}
                </Text>
                <View style={styles.badgesWrap}>
                  {selectedGroup.exercises.map((ex) => (
                    <Badge key={ex.name} label={`${ex.name} · ${formatNumber(ex.sets, 1)}s`} />
                  ))}
                </View>
              </>
            ) : (
              <Text style={styles.mutedText}>
                Nenhuma série válida registrada para este grupo muscular no período selecionado.
              </Text>
            )}
          </Card>
        ) : null}

        <Card>
          <Text style={styles.sectionLabel}>Distribuição por grupo muscular</Text>
          {muscleReport.groups.length === 0 ? (
            <EmptyState
              title="Sem séries neste período"
              message="Finalize treinos para ver o mapa de calor e a distribuição de volume."
            />
          ) : (
            <View style={styles.barList}>
              {muscleReport.groups.map((g) => {
                const pct = Math.max(4, Math.round((g.sets / maxSets) * 100));
                const isSelected = selectedMuscleId === g.muscleId;
                return (
                  <TouchableOpacity
                    key={g.muscleId}
                    style={[styles.barRow, isSelected && styles.barRowSelected]}
                    onPress={() =>
                      store.setUI({ selectedMuscleId: isSelected ? '' : g.muscleId })
                    }
                    activeOpacity={0.75}
                  >
                    <View style={styles.barHead}>
                      <Text style={styles.barLabel}>{getMuscleLabel(g.muscleId)}</Text>
                      <View style={styles.barRight}>
                        <Badge label={g.band.label} />
                        <Text style={[styles.barVal, styles.tabular]}>
                          {formatNumber(g.sets, 1)}s
                        </Text>
                      </View>
                    </View>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${pct}%` }]} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </Card>
      </View>
    );
  };

  const renderProgressTab = (): React.JSX.Element => {
    if (!selectedProgressMeta) {
      return (
        <Card>
          <EmptyState
            title="Sem dados para gráficos ainda"
            message="Complete e salve pelo menos um treino para visualizar sua curva de carga, 1RM estimado e volume."
          />
        </Card>
      );
    }

    const isTimed = selectedProgressMeta.type === 'timed';
    const durUnit = selectedProgressMeta.durationUnit;
    const bestMax = progressPoints.length ? Math.max(...progressPoints.map((p) => p.maxMetric)) : 0;
    const bestTotal = progressPoints.length ? Math.max(...progressPoints.map((p) => p.totalMetric)) : 0;
    const best1RM = progressPoints.length ? Math.max(...progressPoints.map((p) => p.est1RM || 0)) : 0;
    const relStrength = !isTimed && best1RM > 0 && bodyTrend.latestWeight > 0
      ? computeRelativeStrength(best1RM, bodyTrend.latestWeight)
      : 0;

    return (
      <View style={styles.tabStack}>
        <Card>
          <Text style={styles.fieldLabel}>Selecionar exercício</Text>
          <TouchableOpacity
            style={styles.selectBtn}
            onPress={() => setProgressPickerOpen(true)}
            activeOpacity={0.75}
          >
            <Text style={styles.selectBtnText} numberOfLines={1}>
              {selectedProgressMeta.name}
            </Text>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path d="M6 9l6 6 6-6" stroke={colors.textMuted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </TouchableOpacity>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {PROGRESS_RANGES.map((r) => {
              const isActive = (ui.progressRange || 'all') === r.id;
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => store.setUI({ progressRange: r.id })}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Button
            title="Ver guia e mapa muscular"
            variant="secondary"
            size="sm"
            onPress={() => setGuideExerciseName(selectedProgressMeta.name)}
            style={styles.guideBtn}
          />
        </Card>

        <Card>
          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>{isTimed ? 'Melhor tempo' : 'Maior carga'}</Text>
              <Text style={[styles.statValue, styles.tabular]}>
                {isTimed ? `${formatNumber(bestMax, 1)} ${durUnit}` : `${formatNumber(bestMax, 1)} ${unit}`}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>{isTimed ? 'Total máx.' : 'Melhor 1RM'}</Text>
              <Text style={[styles.statValue, styles.tabular]}>
                {isTimed
                  ? `${formatNumber(bestTotal, 1)} ${durUnit}`
                  : (best1RM > 0 ? `${formatNumber(best1RM, 1)} ${unit}` : '—')}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>{isTimed ? 'Sessões' : 'Maior volume'}</Text>
              <Text style={[styles.statValue, styles.tabular]}>
                {isTimed ? String(progressPoints.length) : formatVolume(bestTotal, unit)}
              </Text>
            </View>
          </View>
          {relStrength > 0 ? (
            <View style={styles.relStrengthRow}>
              <Badge
                label={`Força relativa: ${formatNumber(relStrength, 2)}x peso corporal`}
                variant="primary"
              />
            </View>
          ) : null}
        </Card>

        {progressPoints.length > 0 ? (
          <>
            {!isTimed ? (
              <Card>
                <LineChart
                  title="1RM estimado"
                  points={progressPoints.map((p) => ({
                    label: p.label,
                    value: p.est1RM,
                    fullDate: p.fullDate,
                    isPR: p.isPR
                  }))}
                  color={colors.gold}
                  unit={unit}
                  chartId="progress-1rm"
                />
              </Card>
            ) : null}
            <Card>
              <LineChart
                title={isTimed ? `Melhor duração (${durUnit})` : `Maior carga (${unit})`}
                points={progressPoints.map((p) => ({
                  label: p.label,
                  value: p.maxMetric,
                  fullDate: p.fullDate,
                  isPR: p.isPR
                }))}
                color={colors.primary}
                unit={isTimed ? durUnit : unit}
                chartId="progress-max"
              />
            </Card>
            <Card>
              <LineChart
                title={isTimed ? `Duração total (${durUnit})` : `Volume total (${unit})`}
                points={progressPoints.map((p) => ({
                  label: p.label,
                  value: p.totalMetric,
                  fullDate: p.fullDate,
                  isPR: p.isPR
                }))}
                color={colors.accent}
                unit={isTimed ? durUnit : unit}
                chartId="progress-vol"
              />
            </Card>
          </>
        ) : (
          <Card>
            <EmptyState
              title="Sem registros nesta janela"
              message="Tente ampliar o período (ex.: Tudo) para ver a evolução completa."
            />
          </Card>
        )}

        {progressPoints.length > 0 ? (
          <Card>
            <Text style={styles.sectionLabel}>Histórico de {selectedProgressMeta.name}</Text>
            <View style={styles.progressHistList}>
              {[...progressPoints].reverse().map((p, idx) => (
                <View key={`${p.fullDate}-${idx}`} style={styles.progressHistRow}>
                  <View style={styles.progressHistHead}>
                    <Text style={styles.progressHistDate}>{p.fullDate}</Text>
                    {p.isPR ? <Badge label="PR" variant="gold" /> : null}
                  </View>
                  <Text style={[styles.progressHistSets, styles.tabular]}>{p.setsText}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}
      </View>
    );
  };

  const renderRecordsTab = (): React.JSX.Element => {
    if (!prBoard.length) {
      return (
        <Card>
          <EmptyState
            title="Quadro de recordes vazio"
            message="Finalize treinos para montar automaticamente seu painel de recordes pessoais (PRs e Rep Maxes)."
          />
        </Card>
      );
    }

    const muscleIds = Array.from(new Set(prBoard.map((r) => r.primaryMuscle).filter(Boolean)))
      .sort((a, b) => getMuscleLabel(a).localeCompare(getMuscleLabel(b), 'pt-BR'));
    const activeFilter = ui.prMuscleFilter || 'all';
    const visible = activeFilter === 'all'
      ? prBoard
      : prBoard.filter((r) => r.primaryMuscle === activeFilter);

    return (
      <Card>
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionLabel}>Quadro de Recordes (PRs)</Text>
          <Badge label={`${visible.length} exercício(s)`} variant="gold" />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === 'all' && styles.filterChipActive]}
            onPress={() => store.setUI({ prMuscleFilter: 'all' })}
          >
            <Text style={[styles.filterChipText, activeFilter === 'all' && styles.filterChipTextActive]}>
              Todos
            </Text>
          </TouchableOpacity>
          {muscleIds.map((m) => {
            const isActive = activeFilter === m;
            return (
              <TouchableOpacity
                key={m}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => store.setUI({ prMuscleFilter: m })}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {getMuscleLabel(m)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.prList}>
          {visible.map((rec) => {
            const rmEntries = Object.entries(rec.repMaxes || {});
            return (
              <View key={rec.name} style={styles.prCard}>
                <View style={styles.prTop}>
                  <View style={styles.prInfo}>
                    <Text style={styles.prTitle}>{rec.name}</Text>
                    <Text style={styles.prMeta}>
                      {rec.primaryMuscle ? `${getMuscleLabel(rec.primaryMuscle)} · ` : ''}
                      {rec.sessionsCount} sessão(ões)
                    </Text>
                  </View>
                  <Button
                    title="Ver gráfico"
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      store.setUI({
                        selectedProgressExercise: rec.name,
                        historySubTab: 'progress'
                      })
                    }
                  />
                </View>

                {rec.type === 'timed' ? (
                  <View style={styles.badgesWrap}>
                    <Badge
                      label={`Melhor tempo: ${formatNumber(rec.bestDuration, 1)} ${rec.durationUnit}`}
                      variant="gold"
                    />
                    {rec.bestDurationDate ? (
                      <Badge label={formatDateShort(rec.bestDurationDate)} />
                    ) : null}
                  </View>
                ) : (
                  <>
                    <View style={styles.statGrid}>
                      <View style={styles.statBox}>
                        <Text style={styles.statLabel}>Maior carga</Text>
                        <Text style={[styles.statValueSmall, styles.tabular]}>
                          {formatNumber(rec.bestWeight, 1)} {unit}
                        </Text>
                        <Text style={styles.statSub}>
                          {rec.bestWeightReps} reps{rec.bestWeightDate ? ` · ${formatDateShort(rec.bestWeightDate)}` : ''}
                        </Text>
                      </View>
                      <View style={styles.statBox}>
                        <Text style={styles.statLabel}>Melhor 1RM</Text>
                        <Text style={[styles.statValueSmall, styles.statValueGold, styles.tabular]}>
                          {rec.best1RM > 0 ? `${formatNumber(rec.best1RM, 1)} ${unit}` : '—'}
                        </Text>
                        <Text style={styles.statSub}>
                          {rec.best1RMDate ? formatDateShort(rec.best1RMDate) : ''}
                        </Text>
                      </View>
                      <View style={styles.statBox}>
                        <Text style={styles.statLabel}>Melhor vol.</Text>
                        <Text style={[styles.statValueSmall, styles.tabular]}>
                          {formatVolume(rec.bestVolume, unit)}
                        </Text>
                        <Text style={styles.statSub}>
                          {rec.bestVolumeDate ? formatDateShort(rec.bestVolumeDate) : ''}
                        </Text>
                      </View>
                    </View>
                    {rmEntries.length > 0 ? (
                      <View style={styles.badgesWrap}>
                        {rmEntries.map(([rm, w]) => (
                          <Badge key={rm} label={`${rm}RM: ${formatNumber(w, 1)} ${unit}`} />
                        ))}
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            );
          })}
        </View>
      </Card>
    );
  };

  const renderBodyTab = (): React.JSX.Element => {
    const sortedDesc = [...bodyMetrics].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const deltaText = bodyTrend.delta30d === null
      ? '—'
      : `${bodyTrend.delta30d > 0 ? '+' : ''}${formatNumber(bodyTrend.delta30d, 1)} ${unit}`;

    return (
      <View style={styles.tabStack}>
        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Peso corporal e biometria</Text>
            <Button
              title="+ Registrar"
              variant="primary"
              size="sm"
              onPress={() => setBodyModalState({ visible: true })}
            />
          </View>

          {bodyTrend.points.length === 0 ? (
            <EmptyState
              title="Nenhuma pesagem registrada"
              message="Registre seu peso corporal e medidas opcionais para acompanhar a média móvel de 7 dias e calcular sua força relativa."
              actionTitle="+ Registrar primeiro peso"
              onAction={() => setBodyModalState({ visible: true })}
            />
          ) : (
            <View style={styles.statGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Peso atual</Text>
                <Text style={[styles.statValue, styles.tabular]}>
                  {formatNumber(bodyTrend.latestWeight, 1)} {unit}
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Média 7d</Text>
                <Text style={[styles.statValue, styles.tabular]}>
                  {formatNumber(bodyTrend.latestAvg7d, 1)} {unit}
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Var. 30d</Text>
                <Text style={[styles.statValue, styles.tabular]}>{deltaText}</Text>
              </View>
            </View>
          )}
        </Card>

        {bodyTrend.points.length > 0 ? (
          <>
            <Card>
              <LineChart
                title={`Peso corporal (${unit})`}
                points={bodyTrend.points.map((p) => ({
                  label: p.label,
                  value: p.weight,
                  fullDate: p.fullDate
                }))}
                color={colors.primary}
                unit={unit}
                chartId="body-weight"
              />
            </Card>
            {bodyTrend.points.length >= 2 ? (
              <Card>
                <LineChart
                  title={`Média móvel 7 dias (${unit})`}
                  points={bodyTrend.points.map((p) => ({
                    label: p.label,
                    value: p.avg7d,
                    fullDate: p.fullDate
                  }))}
                  color={colors.gold}
                  unit={unit}
                  chartId="body-avg7d"
                />
              </Card>
            ) : null}

            <Card>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>Registros salvos</Text>
                <Text style={[styles.mutedTextSmall, styles.tabular]}>
                  {sortedDesc.length} medição(ões)
                </Text>
              </View>
              <View style={styles.bodyList}>
                {sortedDesc.map((m) => {
                  const wDisp = convertWeight(m.weight, m.unit || 'kg', unit);
                  const extras = [
                    m.bodyFat ? `BF ${formatNumber(m.bodyFat, 1)}%` : '',
                    m.waist ? `Cint. ${formatNumber(m.waist, 1)}cm` : '',
                    m.chest ? `Peit. ${formatNumber(m.chest, 1)}cm` : '',
                    m.arm ? `Braço ${formatNumber(m.arm, 1)}cm` : '',
                    m.thigh ? `Coxa ${formatNumber(m.thigh, 1)}cm` : ''
                  ].filter(Boolean);
                  return (
                    <View key={m.id} style={styles.bodyItem}>
                      <View style={styles.bodyItemInfo}>
                        <Text style={[styles.bodyWeight, styles.tabular]}>
                          {formatNumber(wDisp, 1)} {unit}
                        </Text>
                        <Text style={styles.bodyDate}>{m.date}</Text>
                        {extras.length > 0 ? (
                          <Text style={styles.bodyExtras}>{extras.join(' · ')}</Text>
                        ) : null}
                        {m.notes ? <Text style={styles.bodyNotes}>{m.notes}</Text> : null}
                      </View>
                      <View style={styles.bodyActions}>
                        <Button
                          title="Editar"
                          variant="secondary"
                          size="sm"
                          onPress={() => setBodyModalState({ visible: true, entry: m })}
                        />
                        <Button
                          title="Excluir"
                          variant="danger"
                          size="sm"
                          onPress={() => setDeleteBodyTarget(m)}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>
          </>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm, paddingBottom: 112 }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Evolução</Text>
          <Text style={styles.pageSubtitle}>Histórico, volume muscular, recordes e corpo</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabsRow}
        >
          {SUB_TABS.map((t) => {
            const isActive = activeSubTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.subTabChip, isActive && styles.subTabChipActive]}
                onPress={() => store.setUI({ historySubTab: t.id })}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.subTabText, isActive && styles.subTabTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {activeSubTab === 'sessions' ? renderSessionsTab() : null}
        {activeSubTab === 'muscles' ? renderMusclesTab() : null}
        {activeSubTab === 'progress' ? renderProgressTab() : null}
        {activeSubTab === 'records' ? renderRecordsTab() : null}
        {activeSubTab === 'body' ? renderBodyTab() : null}
      </ScrollView>

      {/* Picker de exercício para aba Progresso */}
      <BottomSheetModal
        visible={progressPickerOpen}
        title="Selecionar exercício"
        onClose={() => setProgressPickerOpen(false)}
      >
        <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
          {groupedProgressExercises.map(([groupLabel, items]) => (
            <View key={groupLabel} style={styles.pickerGroup}>
              <Text style={styles.pickerGroupLabel}>{groupLabel}</Text>
              {items.map((item) => {
                const isSelected = selectedProgressMeta?.name === item.name;
                return (
                  <TouchableOpacity
                    key={item.name}
                    style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                    onPress={() => {
                      store.setUI({ selectedProgressExercise: item.name });
                      setProgressPickerOpen(false);
                    }}
                  >
                    <Text style={styles.pickerItemText}>{item.name}</Text>
                    {isSelected ? <Badge label="Atual" variant="primary" /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </BottomSheetModal>

      <SessionDetailsModal
        visible={detailsSession !== null}
        sessionId={detailsSession?.id || null}
        onEdit={() => {
          const target = detailsSession;
          setDetailsSession(null);
          if (target) setEditSession(target);
        }}
        onClose={() => setDetailsSession(null)}
      />

      <SessionEditModal
        visible={editSession !== null}
        sessionId={editSession?.id || null}
        onSaved={() => setEditSession(null)}
        onClose={() => setEditSession(null)}
      />

      <ExerciseDetailModal
        visible={guideExerciseName !== null}
        exercise={guideExerciseName ? { name: guideExerciseName } : null}
        initialTab="howto"
        onClose={() => setGuideExerciseName(null)}
      />

      <BodyMetricModal
        visible={bodyModalState.visible}
        metricId={bodyModalState.entry?.id || null}
        onSaved={() => setBodyModalState({ visible: false })}
        onClose={() => setBodyModalState({ visible: false })}
      />

      <ConfirmDialog
        visible={deleteSessionTarget !== null}
        title="Excluir sessão?"
        message={`Deseja excluir o registro de "${deleteSessionTarget?.workoutName || ''}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        danger
        onConfirm={handleConfirmDeleteSession}
        onCancel={() => setDeleteSessionTarget(null)}
      />

      <ConfirmDialog
        visible={deleteBodyTarget !== null}
        title="Excluir medição?"
        message={`Deseja excluir a medição corporal de ${deleteBodyTarget?.date || ''}?`}
        confirmText="Excluir"
        danger
        onConfirm={handleConfirmDeleteBody}
        onCancel={() => setDeleteBodyTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md
  },
  pageHeader: {
    marginBottom: 2
  },
  pageTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4
  },
  pageSubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2
  },
  subTabsRow: {
    gap: spacing.sm,
    paddingBottom: 2
  },
  subTabChip: {
    minHeight: TOUCH_TARGET - 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  subTabChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  subTabText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700'
  },
  subTabTextActive: {
    color: colors.onPrimary
  },
  tabStack: {
    gap: spacing.md
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6
  },
  weekNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  navArrowBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  navArrowDisabled: {
    opacity: 0.4
  },
  weekNavCenter: {
    flex: 1,
    alignItems: 'center'
  },
  weekNavTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  weekNavMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  dateFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm
  },
  searchInput: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
    marginBottom: spacing.md
  },
  sessionList: {
    gap: spacing.sm
  },
  sessionCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  sessionInfo: {
    flex: 1,
    minWidth: 0
  },
  sessionName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  sessionDate: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  sessionStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  sessionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border
  },
  chipsRow: {
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  filterChip: {
    minHeight: TOUCH_TARGET - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  filterChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  filterChipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600'
  },
  filterChipTextActive: {
    color: colors.primaryHover,
    fontWeight: '700'
  },
  segWrap: {
    marginBottom: spacing.md
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  statBox: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2
  },
  statValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800'
  },
  statValueSmall: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800'
  },
  statValueGold: {
    color: colors.gold
  },
  statSub: {
    color: colors.textSubtle,
    fontSize: 10,
    marginTop: 2
  },
  mapHint: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: spacing.sm
  },
  selectedMuscleCard: {
    borderColor: colors.primaryBorder
  },
  mutedText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.sm
  },
  mutedTextSmall: {
    color: colors.textMuted,
    fontSize: 12
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  barList: {
    marginTop: spacing.sm,
    gap: spacing.sm
  },
  barRow: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6
  },
  barRowSelected: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft
  },
  barHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  barLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  barRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  barVal: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800'
  },
  barTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.bgInput,
    overflow: 'hidden'
  },
  barFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6
  },
  selectBtn: {
    minHeight: TOUCH_TARGET + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md
  },
  selectBtnText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    flex: 1
  },
  guideBtn: {
    alignSelf: 'flex-start'
  },
  relStrengthRow: {
    marginTop: spacing.xs
  },
  progressHistList: {
    marginTop: spacing.sm,
    gap: spacing.sm
  },
  progressHistRow: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 3
  },
  progressHistHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  progressHistDate: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  progressHistSets: {
    color: colors.textMuted,
    fontSize: 12
  },
  prList: {
    gap: spacing.sm
  },
  prCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm
  },
  prTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  prInfo: {
    flex: 1,
    minWidth: 0
  },
  prTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800'
  },
  prMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  bodyList: {
    gap: spacing.sm
  },
  bodyItem: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  bodyItemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  bodyWeight: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800'
  },
  bodyDate: {
    color: colors.textMuted,
    fontSize: 12
  },
  bodyExtras: {
    color: colors.primary,
    fontSize: 12
  },
  bodyNotes: {
    color: colors.textSubtle,
    fontSize: 12
  },
  bodyActions: {
    gap: 6
  },
  pickerScroll: {
    maxHeight: 400
  },
  pickerGroup: {
    marginBottom: spacing.md,
    gap: 6
  },
  pickerGroupLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  pickerItem: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  pickerItemActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  pickerItemText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    flex: 1
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
