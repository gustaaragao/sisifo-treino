import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ExerciseDemo } from '@/components/ExerciseDemo';
import { MuscleMap } from '@/components/MuscleMap';
import { LineChart } from '@/components/LineChart';
import { Badge, BottomSheetModal, Button, Card, EmptyState, SegmentedControl } from '@/components/ui';
import { useAppStore } from '@/core/store';
import { colors, radius, spacing } from '@/theme/tokens';
import type {
  DurationUnit,
  ExerciseLibraryItem,
  OneRepMaxFormula,
  ResolvedExerciseMeta,
  WeightUnit,
  WorkoutSession
} from '@/types/models';
import {
  formatExerciseMetaLine,
  getEquipmentLabel,
  getMuscleLabel,
  resolveExerciseMetadata
} from '@/utils/catalog-query';
import {
  formatDateFull,
  formatDateShort,
  formatExerciseDuration,
  formatNumber,
  formatVolume,
  roundClean
} from '@/utils/format';
import { convertWeight, estimateOneRepMax, isWarmupSet } from '@/utils/workout-math';

type DetailTab = 'howto' | 'summary' | 'history';

export interface ExerciseDetailModalProps {
  visible: boolean;
  exercise: string | (Partial<ExerciseLibraryItem> & { name: string }) | null;
  initialTab?: DetailTab;
  onClose: () => void;
  onBack?: () => void;
  onSelect?: (meta: ResolvedExerciseMeta) => void;
  selectLabel?: string;
}

interface HistorySetSummary {
  text: string;
  hasPR: boolean;
}

interface ExerciseHistoryEntry {
  sessionId: string;
  workoutName: string;
  dateISO: string;
  label: string;
  fullDate: string;
  isTimed: boolean;
  durationUnit: DurationUnit;
  maxMetric: number;
  totalMetric: number;
  best1RM: number;
  sets: HistorySetSummary[];
}

function CheckIcon({ color = colors.primary }: { color?: string }): React.JSX.Element {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13l4 4L19 7"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function collectExerciseHistory(
  sessions: readonly WorkoutSession[],
  exerciseName: string,
  displayUnit: WeightUnit,
  formula: OneRepMaxFormula = 'epley'
): ExerciseHistoryEntry[] {
  const key = (exerciseName || '').trim().toLowerCase();
  if (!key) return [];

  const entries: ExerciseHistoryEntry[] = [];
  const sorted = [...sessions].sort(
    (a, b) => new Date(a.finishedAt || a.startedAt).getTime() - new Date(b.finishedAt || b.startedAt).getTime()
  );

  for (const sess of sorted) {
    const ex = (sess.exercises || []).find((item) => (item.name || '').trim().toLowerCase() === key);
    if (!ex) continue;
    const completed = (ex.sets || []).filter((st) => st.completed && !isWarmupSet(st));
    if (!completed.length) continue;

    const dt = sess.finishedAt || sess.startedAt;
    const sessUnit: WeightUnit = sess.unit || 'kg';

    if (ex.type === 'timed') {
      const durations = completed.map((st) => Number(st.duration) || 0);
      const durUnit: DurationUnit = ex.durationUnit === 'min' ? 'min' : 's';
      entries.push({
        sessionId: sess.id,
        workoutName: sess.workoutName || 'Treino',
        dateISO: dt,
        label: formatDateShort(dt),
        fullDate: formatDateFull(dt),
        isTimed: true,
        durationUnit: durUnit,
        maxMetric: Math.max(...durations),
        totalMetric: roundClean(durations.reduce((a, b) => a + b, 0)),
        best1RM: 0,
        sets: completed.map((st) => ({
          text: formatExerciseDuration(st.duration, durUnit),
          hasPR: Boolean(st.prDuration)
        }))
      });
    } else {
      let maxWeight = 0;
      let best1RM = 0;
      let totalVol = 0;
      const sets: HistorySetSummary[] = completed.map((st) => {
        const w = convertWeight(st.weight, sessUnit, displayUnit);
        const r = Number(st.reps) || 0;
        if (w > maxWeight) maxWeight = w;
        const est = estimateOneRepMax(w, r, formula);
        if (est > best1RM) best1RM = est;
        totalVol += w * r;
        return {
          text: w > 0 ? `${formatNumber(w)} ${displayUnit} x ${r}` : `${r} reps`,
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

export function ExerciseDetailModal({
  visible,
  exercise,
  initialTab = 'howto',
  onClose,
  onBack,
  onSelect,
  selectLabel = 'Selecionar exercício'
}: ExerciseDetailModalProps): React.JSX.Element {
  const { state } = useAppStore();
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);

  const exerciseKey = typeof exercise === 'string' ? exercise : (exercise?.name || '');

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab, exerciseKey]);

  const meta = useMemo<ResolvedExerciseMeta | null>(() => {
    if (!exercise) return null;
    return resolveExerciseMetadata(exercise, state.exerciseLibrary);
  }, [exercise, state.exerciseLibrary]);

  const unit: WeightUnit = state.settings.unit || 'kg';
  const formula: OneRepMaxFormula = state.settings.oneRepMaxFormula || 'epley';

  const entries = useMemo(() => {
    if (!meta) return [];
    return collectExerciseHistory(state.sessions, meta.name, unit, formula);
  }, [meta, state.sessions, unit, formula]);

  const tabOptions = useMemo<{ value: DetailTab; label: string }[]>(() => [
    { value: 'howto', label: 'Como fazer' },
    { value: 'summary', label: 'Resumo' },
    { value: 'history', label: `Histórico (${entries.length})` }
  ], [entries.length]);

  const subtitle = meta
    ? formatExerciseMetaLine(meta) || (meta.isCustom ? 'Exercício personalizado' : '')
    : '';

  const muscleLabel = meta ? getMuscleLabel(meta.primaryMuscle) : '';
  const equipLabel = meta ? getEquipmentLabel(meta.equipment) : '';
  const secondaryLabels = meta ? meta.secondaryMuscles.map(getMuscleLabel).filter(Boolean) : [];

  const chartPoints = useMemo(() => (
    entries.map((e) => ({
      label: e.label,
      fullDate: e.fullDate,
      value: e.maxMetric
    }))
  ), [entries]);

  const reversedEntries = useMemo(() => [...entries].reverse(), [entries]);

  const isTimed = meta?.type === 'timed';
  const durUnit: DurationUnit = meta?.durationUnit === 'min' ? 'min' : 's';
  const bestMax = entries.length ? Math.max(...entries.map((e) => e.maxMetric)) : 0;
  const bestTotal = entries.length ? Math.max(...entries.map((e) => e.totalMetric)) : 0;
  const best1RM = entries.length ? Math.max(...entries.map((e) => e.best1RM)) : 0;

  const footer = onSelect && meta ? (
    <View style={styles.footerRow}>
      <Button
        title={onBack ? 'Voltar' : 'Fechar'}
        variant="secondary"
        onPress={onBack || onClose}
        style={styles.footerBtn}
      />
      <Button
        title={selectLabel}
        variant="primary"
        onPress={() => {
          onSelect(meta);
          onClose();
        }}
        style={styles.footerBtn}
      />
    </View>
  ) : undefined;

  return (
    <BottomSheetModal
      visible={visible && Boolean(meta)}
      title={meta?.name || 'Exercício'}
      subtitle={subtitle || undefined}
      onClose={onClose}
      onBack={onBack}
      footer={footer}
    >
      {meta ? (
        <View>
          <SegmentedControl
            options={tabOptions}
            value={activeTab}
            onChange={setActiveTab}
            style={styles.segmented}
          />

          {activeTab === 'howto' ? (
            <View>
              <ExerciseDemo movement={meta.movementId || 'generic'} />

              <View style={styles.metaBadges}>
                {muscleLabel ? <Badge label={muscleLabel} variant="primary" /> : null}
                {equipLabel ? <Badge label={equipLabel} /> : null}
                <Badge label={meta.type === 'timed' ? `Tempo (${durUnit})` : 'Carga e reps'} />
                <Badge label={`Descanso ~${Number(meta.defaultRest) || 90}s`} />
              </View>

              {meta.primaryMuscle ? (
                <Card variant="surface" style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>MAPA MUSCULAR</Text>
                    {secondaryLabels.length > 0 ? (
                      <Text style={styles.sectionMeta}>+{secondaryLabels.length} secundário(s)</Text>
                    ) : null}
                  </View>
                  <MuscleMap
                    primary={meta.primaryMuscle}
                    secondary={meta.secondaryMuscles}
                  />
                </Card>
              ) : null}

              {meta.instructions.length > 0 ? (
                <Card variant="surface" style={styles.section}>
                  <Text style={[styles.sectionTitle, styles.sectionTitleSpacer]}>PASSO A PASSO</Text>
                  <View style={styles.instructionsList}>
                    {meta.instructions.map((step, idx) => (
                      <View key={`${idx}_${step.slice(0, 12)}`} style={styles.instructionRow}>
                        <Text style={styles.instructionNum}>{idx + 1}.</Text>
                        <Text style={styles.instructionText}>{step}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : (
                <Card variant="surface" style={styles.section}>
                  <Text style={styles.customEmptyText}>
                    Exercício personalizado sem instruções cadastradas. Use as observações do treino para anotar seus ajustes.
                  </Text>
                </Card>
              )}

              {meta.cues.length > 0 ? (
                <Card variant="surface" style={styles.section}>
                  <Text style={[styles.sectionTitle, styles.sectionTitleSpacer]}>PONTOS DE ATENÇÃO</Text>
                  <View style={styles.cueList}>
                    {meta.cues.map((cue, idx) => (
                      <View key={`${idx}_${cue.slice(0, 12)}`} style={styles.cuePill}>
                        <CheckIcon color={colors.primary} />
                        <Text style={styles.cueText}>{cue}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : null}
            </View>
          ) : null}

          {activeTab === 'summary' ? (
            entries.length === 0 ? (
              <EmptyState
                title="Sem histórico ainda"
                message={`Complete e salve um treino com "${meta.name}" para acompanhar seus recordes e evolução.`}
              />
            ) : (
              <View>
                <View style={styles.statGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>{isTimed ? 'Recorde tempo' : 'Maior carga'}</Text>
                    <Text style={[styles.statValue, styles.goldValue]}>
                      {formatNumber(bestMax, 1)} {isTimed ? durUnit : unit}
                    </Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>{isTimed ? 'Maior total' : '1RM estimado'}</Text>
                    <Text style={styles.statValue}>
                      {isTimed
                        ? `${formatNumber(bestTotal, 1)} ${durUnit}`
                        : (best1RM > 0 ? `${formatNumber(best1RM, 1)} ${unit}` : '-')}
                    </Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>{isTimed ? 'Sessões' : 'Melhor volume'}</Text>
                    <Text style={styles.statValue}>
                      {isTimed ? String(entries.length) : formatVolume(bestTotal, unit)}
                    </Text>
                  </View>
                </View>

                <LineChart
                  title={isTimed ? `Evolução - Maior tempo (${durUnit})` : `Evolução - Maior carga (${unit})`}
                  points={chartPoints}
                  color={colors.gold}
                  unit={isTimed ? durUnit : unit}
                  chartId="detail-max"
                />
              </View>
            )
          ) : null}

          {activeTab === 'history' ? (
            reversedEntries.length === 0 ? (
              <EmptyState
                title="Nenhuma sessão registrada"
                message="Assim que você concluir séries deste exercício, cada execução aparecerá aqui."
              />
            ) : (
              <View style={styles.historyList}>
                {reversedEntries.map((entry) => (
                  <Card key={entry.sessionId} variant="surface" style={styles.historyItem}>
                    <View style={styles.historyTop}>
                      <View style={styles.historyTitleWrap}>
                        <Text style={styles.historyDate}>{entry.fullDate}</Text>
                        <Text style={styles.historyWorkout}>{entry.workoutName}</Text>
                      </View>
                      <Badge
                        label={
                          entry.isTimed
                            ? `${formatNumber(entry.totalMetric, 1)} ${entry.durationUnit}`
                            : formatVolume(entry.totalMetric, unit)
                        }
                        variant="primary"
                      />
                    </View>
                    <View style={styles.historySets}>
                      {entry.sets.map((st, idx) => (
                        <Badge
                          key={`${entry.sessionId}_${idx}`}
                          label={`S${idx + 1}: ${st.text}${st.hasPR ? ' · PR' : ''}`}
                          variant={st.hasPR ? 'gold' : 'default'}
                        />
                      ))}
                    </View>
                  </Card>
                ))}
              </View>
            )
          ) : null}
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  segmented: {
    marginBottom: spacing.md
  },
  metaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    marginBottom: spacing.lg
  },
  section: {
    padding: spacing.md,
    marginBottom: spacing.md
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7
  },
  sectionTitleSpacer: {
    marginBottom: spacing.sm
  },
  sectionMeta: {
    color: colors.textSubtle,
    fontSize: 12
  },
  instructionsList: {
    gap: spacing.sm
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  instructionNum: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
    width: 18
  },
  instructionText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    lineHeight: 20
  },
  customEmptyText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    paddingVertical: spacing.xs
  },
  cueList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  cuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder
  },
  cueText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700'
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    gap: 4
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600'
  },
  statValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums']
  },
  goldValue: {
    color: colors.gold
  },
  historyList: {
    gap: spacing.sm
  },
  historyItem: {
    padding: spacing.md
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  historyTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  historyDate: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  historyWorkout: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  historySets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  }
});
