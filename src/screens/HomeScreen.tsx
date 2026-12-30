import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMarkSvg } from '@/components/BrandMarkSvg';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState
} from '@/components/ui';
import { WeekStrip } from '@/components/WeekStrip';
import { DAY_NAMES_FULL, DAY_NAMES_SHORT, TABS } from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { skipOnboardingTour, startOnboardingTour } from '@/services/onboarding-tour';
import { startEmptySession, startSessionNow } from '@/services/workout-session';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { Workout } from '@/types/models';
import { formatClock, formatDateFull, formatVolume } from '@/utils/format';
import { showToast } from '@/utils/toast';
import {
  computeSessionStats,
  computeWeeklyStreak,
  computeWeeklySummary
} from '@/utils/workout-math';

interface PendingReplaceState {
  kind: 'workout' | 'empty';
  workout?: Workout;
}

export function HomeScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const { activeSession, sessions, settings } = snap.state;
  const activePlan = store.getActivePlan();
  const workouts = store.getWorkouts();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pendingReplace, setPendingReplace] = useState<PendingReplaceState | null>(null);

  const activeSessionId = activeSession?.id;

  useEffect(() => {
    if (!activeSessionId) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [activeSessionId]);

  const today = useMemo(() => new Date(), []);
  const todayDay = today.getDay();

  const todayWorkouts = useMemo(
    () => workouts.filter((w) => (w.days || []).includes(todayDay)),
    [workouts, todayDay]
  );

  const weekSummary = useMemo(
    () => computeWeeklySummary(sessions, workouts, settings.unit, 0, today),
    [sessions, workouts, settings.unit, today]
  );

  const streak = useMemo(
    () => computeWeeklyStreak(sessions, workouts, today),
    [sessions, workouts, today]
  );

  const activeStats = useMemo(() => {
    if (!activeSession) return null;
    return computeSessionStats(activeSession, activeSession.unit);
  }, [activeSession]);

  const elapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - new Date(activeSession.startedAt).getTime()) / 1000))
    : 0;

  const todayRestNote = activePlan?.restDays?.[todayDay] || '';
  const primaryTodayWorkout = todayWorkouts[0] || null;

  const requestStartWorkout = (workout: Workout): void => {
    if (activeSession) {
      setPendingReplace({ kind: 'workout', workout });
      return;
    }
    startSessionNow(workout);
    showToast(`Treino "${workout.name}" iniciado!`);
  };

  const requestStartEmpty = (): void => {
    if (activeSession) {
      setPendingReplace({ kind: 'empty' });
      return;
    }
    startEmptySession();
    showToast('Treino livre iniciado!');
  };

  const confirmPendingReplace = (): void => {
    if (!pendingReplace) return;
    const action = pendingReplace;
    setPendingReplace(null);
    if (action.kind === 'workout' && action.workout) {
      startSessionNow(action.workout);
      showToast(`Treino "${action.workout.name}" iniciado!`);
    } else {
      startEmptySession();
      showToast('Treino livre iniciado!');
    }
  };

  const primaryTodaySets = primaryTodayWorkout
    ? (primaryTodayWorkout.exercises || []).reduce((acc, e) => acc + (Number(e.sets) || 1), 0)
    : 0;

  const extraTodayWorkouts = todayWorkouts.slice(1);
  const otherWorkouts = workouts.filter((w) => !todayWorkouts.some((tw) => tw.id === w.id));
  const listWorkouts = [...extraTodayWorkouts, ...otherWorkouts];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm, paddingBottom: 112 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <View style={styles.brandHeader}>
            <View style={styles.brandMark}>
              <BrandMarkSvg size={32} />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.pageTitle} numberOfLines={1}>Sísifo Treino</Text>
              <Text style={styles.pageSubtitle} numberOfLines={1}>
                {formatDateFull(today.toISOString())} · Ficha: {activePlan?.name || 'Padrão'}
              </Text>
            </View>
          </View>
        </View>

        {!settings.onboardingCompleted && !activeSession ? (
          <Card style={styles.onboardingBanner}>
            <View style={styles.sectionLabelRow}>
              <Text style={styles.sectionLabelText}>Primeiros passos</Text>
              <Badge label="Tour interativo" />
            </View>
            <Text style={styles.onboardingTitle}>Conheça o Sísifo Treino em 1 minuto</Text>
            <Text style={styles.onboardingDesc}>
              Faça um passeio rápido pelas telas de treino, catálogo visual, evolução e backup local antes de começar.
            </Text>
            <View style={styles.onboardingActions}>
              <Button
                title="Fazer tour guiado"
                variant="primary"
                size="sm"
                onPress={() => startOnboardingTour()}
              />
              <Button
                title="Dispensar"
                variant="ghost"
                size="sm"
                onPress={() => skipOnboardingTour()}
              />
            </View>
          </Card>
        ) : null}

        {activeSession && activeStats ? (
          <Card style={styles.activeBanner}>
            <View style={styles.sectionLabelRow}>
              <Text style={styles.highlightLabelText}>Em andamento agora</Text>
              <Text style={[styles.clockText, styles.tabular]}>{formatClock(elapsedSeconds)}</Text>
            </View>
            <Text style={styles.activeTitle} numberOfLines={2}>{activeSession.workoutName}</Text>
            <Text style={styles.mutedDesc}>
              {activeStats.completedSets} de {activeStats.totalSets} séries concluídas · Volume:{' '}
              {formatVolume(activeStats.totalVolume, activeSession.unit)}
            </Text>
            <Button
              title="Continuar treino"
              variant="gold"
              block
              onPress={() => store.setUI({ tab: TABS.WORKOUT })}
            />
          </Card>
        ) : null}

        {primaryTodayWorkout ? (
          <Card style={styles.todayCard}>
            <View style={styles.sectionLabelRow}>
              <Text style={styles.highlightLabelText}>
                Treino de hoje · {DAY_NAMES_FULL[todayDay]}
              </Text>
              <Badge
                label={`${(primaryTodayWorkout.exercises || []).length} exercícios`}
                variant="primary"
              />
            </View>
            <Text style={styles.todayTitle}>{primaryTodayWorkout.name}</Text>
            <Text style={styles.mutedDesc}>
              {primaryTodaySets} séries planejadas
              {primaryTodayWorkout.notes ? ` · ${primaryTodayWorkout.notes}` : ''}
            </Text>
            <View style={styles.chipsWrap}>
              {(primaryTodayWorkout.exercises || []).slice(0, 5).map((ex) => (
                <View key={ex.id} style={styles.exerciseChip}>
                  <Text style={styles.exerciseChipText} numberOfLines={1}>{ex.name}</Text>
                  <Text style={[styles.exerciseChipMeta, styles.tabular]}>
                    {ex.sets}×{ex.reps}
                  </Text>
                </View>
              ))}
              {(primaryTodayWorkout.exercises || []).length > 5 ? (
                <Badge label={`+${primaryTodayWorkout.exercises.length - 5}`} />
              ) : null}
            </View>
            <Button
              title={activeSession ? 'Iniciar novo treino de hoje' : 'Iniciar treino de hoje'}
              variant="primary"
              block
              onPress={() => requestStartWorkout(primaryTodayWorkout)}
            />
          </Card>
        ) : (
          <Card>
            <View style={styles.sectionLabelRow}>
              <Text style={styles.sectionLabelText}>
                {DAY_NAMES_FULL[todayDay]} · Dia de descanso
              </Text>
              <Badge label="Recuperação" />
            </View>
            <Text style={styles.restTitle}>Sem musculação agendada para hoje</Text>
            <Text style={styles.mutedDesc}>
              {todayRestNote || 'Aproveite para recuperar, alongar ou fazer um cardio leve. Se quiser treinar, escolha abaixo.'}
            </Text>
          </Card>
        )}

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabelText}>Esta semana</Text>
            <View style={styles.weekHeaderRight}>
              {streak.currentStreak > 0 ? (
                <Badge label={`Seq. ${streak.currentStreak} sem.`} variant="primary" />
              ) : null}
              <Text style={[styles.weekRatioText, styles.tabular]}>
                {weekSummary.doneCount}/{weekSummary.plannedCount} treinos
              </Text>
            </View>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Feitos</Text>
              <Text style={[styles.statValue, styles.tabular]}>{weekSummary.doneCount}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Planejados</Text>
              <Text style={[styles.statValue, styles.tabular]}>{weekSummary.plannedCount}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Volume</Text>
              <Text style={[styles.statValue, styles.tabular]} numberOfLines={1}>
                {formatVolume(weekSummary.totalVolume, settings.unit)}
              </Text>
            </View>
          </View>
          <View style={styles.weekStripWrap}>
            <WeekStrip
              plannedDays={weekSummary.plannedDays}
              doneDays={weekSummary.doneDays}
              highlightToday
            />
          </View>
        </Card>

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabelText}>Escolher outro treino</Text>
            <Button
              title="Editar fichas"
              variant="ghost"
              size="sm"
              onPress={() => store.setUI({ tab: TABS.PLANS })}
            />
          </View>

          {workouts.length === 0 ? (
            <EmptyState
              title="Nenhum treino cadastrado"
              message="Crie seu primeiro treino na aba Fichas para começar."
              actionTitle="Ir para Fichas"
              onAction={() => store.setUI({ tab: TABS.PLANS })}
            />
          ) : (
            <View style={styles.workoutList}>
              {listWorkouts.map((w) => {
                const daysLabel = (w.days || []).length
                  ? w.days.map((d) => DAY_NAMES_SHORT[d]).join(', ')
                  : 'Sem dia fixo';
                const setsCount = (w.exercises || []).reduce((acc, e) => acc + (Number(e.sets) || 1), 0);
                return (
                  <View key={w.id} style={styles.workoutRow}>
                    <TouchableOpacity
                      style={styles.workoutRowInfo}
                      activeOpacity={0.75}
                      onPress={() => requestStartWorkout(w)}
                      accessibilityRole="button"
                      accessibilityLabel={`Iniciar ${w.name}`}
                    >
                      <Text style={styles.workoutRowTitle} numberOfLines={1}>{w.name}</Text>
                      <Text style={styles.workoutRowMeta} numberOfLines={1}>
                        {daysLabel} · {(w.exercises || []).length} ex. · {setsCount} séries
                      </Text>
                    </TouchableOpacity>
                    <Button
                      title="Iniciar"
                      variant="secondary"
                      size="sm"
                      onPress={() => requestStartWorkout(w)}
                    />
                  </View>
                );
              })}
              {listWorkouts.length === 0 && primaryTodayWorkout ? (
                <Text style={styles.allShownNote}>
                  O único treino cadastrado na ficha já está em destaque acima.
                </Text>
              ) : null}
            </View>
          )}

          <View style={styles.emptyWorkoutBtnWrap}>
            <Button
              title="+ Iniciar treino livre (vazio)"
              variant="secondary"
              size="sm"
              block
              onPress={requestStartEmpty}
            />
          </View>
        </Card>
      </ScrollView>

      <ConfirmDialog
        visible={pendingReplace !== null}
        title="Substituir treino em andamento?"
        message={
          pendingReplace?.kind === 'workout' && pendingReplace.workout
            ? `Você já tem "${activeSession?.workoutName || ''}" em andamento. Deseja descartar o atual e iniciar "${pendingReplace.workout.name}"?`
            : `Você já tem "${activeSession?.workoutName || ''}" em andamento. Deseja descartar e iniciar um treino livre?`
        }
        confirmText={pendingReplace?.kind === 'empty' ? 'Iniciar treino livre' : 'Iniciar novo treino'}
        danger
        onConfirm={confirmPendingReplace}
        onCancel={() => setPendingReplace(null)}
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
    marginBottom: spacing.xs
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0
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
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  sectionLabelText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    flexShrink: 1
  },
  highlightLabelText: {
    color: colors.primaryHover,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    flexShrink: 1
  },
  onboardingBanner: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.bgElevated
  },
  onboardingTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4
  },
  onboardingDesc: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md
  },
  onboardingActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm
  },
  activeBanner: {
    borderColor: colors.goldBorder,
    backgroundColor: colors.bgElevated
  },
  clockText: {
    color: colors.gold,
    fontSize: 14,
    fontWeight: '800'
  },
  activeTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 4
  },
  todayCard: {
    borderColor: colors.primaryBorder
  },
  todayTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 4
  },
  restTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4
  },
  mutedDesc: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.lg
  },
  exerciseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border
  },
  exerciseChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1
  },
  exerciseChipMeta: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600'
  },
  weekHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  weekRatioText: {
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
    fontSize: 16,
    fontWeight: '800'
  },
  weekStripWrap: {
    marginTop: 2
  },
  workoutList: {
    gap: spacing.sm
  },
  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: TOUCH_TARGET + 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border
  },
  workoutRowInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    minHeight: TOUCH_TARGET
  },
  workoutRowTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  workoutRowMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  allShownNote: {
    color: colors.textSubtle,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: spacing.sm
  },
  emptyWorkoutBtnWrap: {
    marginTop: spacing.md
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
