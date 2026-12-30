import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MuscleMap } from '@/components/MuscleMap';
import { Badge, BottomSheetModal, Button, Card } from '@/components/ui';
import { SET_TYPE_META } from '@/core/constants';
import { useAppStore } from '@/core/store';
import { colors, radius, spacing } from '@/theme/tokens';
import type { WeightUnit } from '@/types/models';
import { resolveExerciseMetadata } from '@/utils/catalog-query';
import {
  formatDateFull,
  formatDateShort,
  formatDurationHuman,
  formatExerciseDuration,
  formatNumber,
  formatTimeHM,
  formatVolume
} from '@/utils/format';
import {
  compareWithPreviousSession,
  computeMuscleVolume,
  computeSessionStats,
  convertWeight,
  estimateOneRepMax,
  formatEffortLabel,
  isWarmupSet,
  normalizeSetType
} from '@/utils/workout-math';

export interface SessionDetailsModalProps {
  visible: boolean;
  sessionId: string | null;
  onClose: () => void;
  onEdit?: (sessionId: string) => void;
}

export function SessionDetailsModal({
  visible,
  sessionId,
  onClose,
  onEdit
}: SessionDetailsModalProps): React.JSX.Element {
  const { state } = useAppStore();

  const session = useMemo(
    () => (sessionId ? state.sessions.find((s) => s.id === sessionId) || null : null),
    [sessionId, state.sessions]
  );

  const unit: WeightUnit = state.settings.unit || 'kg';
  const effortScale = state.settings.effortScale || 'rir';
  const formula = state.settings.oneRepMaxFormula || 'epley';

  const stats = useMemo(
    () => (session ? computeSessionStats(session, unit) : null),
    [session, unit]
  );

  const comparison = useMemo(
    () => (session ? compareWithPreviousSession(state.sessions, session, unit) : null),
    [state.sessions, session, unit]
  );

  const muscleReport = useMemo(() => {
    if (!session) return null;
    return computeMuscleVolume([session], {
      resolveMeta: (ex) => resolveExerciseMetadata(ex, state.exerciseLibrary),
      displayUnit: unit,
      mode: 'effective',
      period: 'all'
    });
  }, [session, state.exerciseLibrary, unit]);

  const dateSubtitle = session
    ? `${formatDateFull(session.finishedAt || session.startedAt)} · ${formatTimeHM(session.finishedAt || session.startedAt)}`
    : undefined;

  const footer = (
    <View style={styles.footerRow}>
      {onEdit && session ? (
        <Button
          title="Editar sessão"
          variant="secondary"
          onPress={() => onEdit(session.id)}
          style={styles.footerBtn}
        />
      ) : null}
      <Button
        title="Fechar"
        variant="primary"
        onPress={onClose}
        style={styles.footerBtn}
      />
    </View>
  );

  const volSign = comparison && comparison.volumeDelta > 0 ? '+' : '';
  const pctText = comparison && comparison.volumeDeltaPct !== null
    ? ` (${comparison.volumeDeltaPct > 0 ? '+' : ''}${formatNumber(comparison.volumeDeltaPct, 1)}%)`
    : '';
  const setsSign = comparison && comparison.setsDelta > 0 ? '+' : '';

  return (
    <BottomSheetModal
      visible={visible && Boolean(session)}
      title={session?.workoutName || 'Sessão'}
      subtitle={dateSubtitle}
      onClose={onClose}
      footer={footer}
      maxHeightRatio={0.92}
    >
      {session && stats ? (
        <View>
          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Duração</Text>
              <Text style={styles.statValue}>{formatDurationHuman(session.durationSeconds)}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Séries válidas</Text>
              <Text style={styles.statValue}>{stats.completedSets}/{stats.totalSets}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Volume</Text>
              <Text style={styles.statValue}>{formatVolume(stats.totalVolume, unit)}</Text>
            </View>
          </View>

          {comparison ? (
            <View style={styles.compBanner}>
              <Text style={styles.compTitle}>
                Comparado ao treino anterior ({formatDateShort(comparison.previousDate)})
              </Text>
              <View style={styles.compBadges}>
                <Badge
                  label={`Volume: ${volSign}${formatNumber(comparison.volumeDelta)} ${unit}${pctText}`}
                  variant={comparison.volumeDelta >= 0 ? 'primary' : 'default'}
                />
                {comparison.setsDelta !== 0 ? (
                  <Badge label={`Séries: ${setsSign}${comparison.setsDelta}`} />
                ) : null}
              </View>
            </View>
          ) : null}

          {muscleReport && muscleReport.groups.length > 0 ? (
            <Card variant="surface" style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>MÚSCULOS TRABALHADOS NESTA SESSÃO</Text>
              <MuscleMap
                heatmapScores={muscleReport.scoreMap}
                unitLabel="séries"
              />
            </Card>
          ) : null}

          {session.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesText}>
                <Text style={styles.notesStrong}>Notas da sessão: </Text>
                {session.notes}
              </Text>
            </View>
          ) : null}

          <View style={styles.exerciseList}>
            {(session.exercises || []).map((ex, exIdx) => {
              const sessUnit: WeightUnit = session.unit || 'kg';
              const best1RM = ex.type === 'timed'
                ? 0
                : Math.max(
                    0,
                    ...(ex.sets || [])
                      .filter((st) => st.completed && !isWarmupSet(st))
                      .map((st) => estimateOneRepMax(convertWeight(st.weight, sessUnit, unit), st.reps, formula))
                  );

              let workingSeq = 0;

              return (
                <Card key={`${ex.exerciseId || ex.name}_${exIdx}`} variant="surface" style={styles.exCard}>
                  <View style={styles.exHeader}>
                    <Text style={styles.exTitle}>{ex.name}</Text>
                    {best1RM > 0 ? (
                      <Badge label={`1RM ~${formatNumber(best1RM, 1)} ${unit}`} />
                    ) : null}
                  </View>

                  {(ex.sets || []).map((st, setIdx) => {
                    const type = normalizeSetType(st.setType);
                    if (!isWarmupSet(st)) workingSeq += 1;
                    const label = type === 'normal'
                      ? `Série ${workingSeq}`
                      : `${SET_TYPE_META[type].code} · ${SET_TYPE_META[type].label}`;
                    const w = convertWeight(st.weight, sessUnit, unit);
                    const valueText = ex.type === 'timed'
                      ? formatExerciseDuration(st.duration, ex.durationUnit)
                      : (w > 0 ? `${formatNumber(w)} ${unit} x ${st.reps} reps` : `${st.reps} reps`);
                    const effort = !isWarmupSet(st) ? formatEffortLabel(st.rir, effortScale) : '';
                    const isPR = !isWarmupSet(st) && Boolean(st.prWeight || st.prReps || st.prDuration || st.pr1RM);

                    return (
                      <View key={st.id || `${exIdx}_${setIdx}`} style={styles.setRow}>
                        <Text style={[styles.setLabel, !st.completed && styles.setDimmed]}>
                          {label}{st.completed ? '' : ' (não concluída)'}
                        </Text>
                        <Text style={[styles.setValue, !st.completed && styles.setDimmed]}>
                          {valueText}
                          {effort ? <Text style={styles.setEffort}> · {effort}</Text> : null}
                          {isPR ? <Text style={styles.setPR}> · PR</Text> : null}
                        </Text>
                      </View>
                    );
                  })}

                  {ex.notes ? (
                    <Text style={styles.exNotes}>Obs.: {ex.notes}</Text>
                  ) : null}
                </Card>
              );
            })}
          </View>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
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
  compBanner: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  compTitle: {
    color: colors.textMuted,
    fontSize: 12
  },
  compBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  sectionCard: {
    padding: spacing.md,
    marginBottom: spacing.md
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: spacing.sm
  },
  notesBox: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  notesText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19
  },
  notesStrong: {
    color: colors.text,
    fontWeight: '700'
  },
  exerciseList: {
    gap: 10
  },
  exCard: {
    padding: spacing.md
  },
  exHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 6
  },
  exTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '800'
  },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4
  },
  setLabel: {
    color: colors.text,
    fontSize: 13,
    flexShrink: 1
  },
  setValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'right'
  },
  setDimmed: {
    color: colors.textSubtle
  },
  setEffort: {
    color: colors.textMuted,
    fontWeight: '600'
  },
  setPR: {
    color: colors.gold,
    fontWeight: '800'
  },
  exNotes: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: spacing.sm
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  }
});
