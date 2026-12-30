import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  ExerciseDetailModal,
  ExercisePickerModal,
  PlanFormModal,
  WorkoutFormModal
} from '@/components/modals';
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  EmptyState
} from '@/components/ui';
import { DAY_NAMES_SHORT, WEEK_ORDER } from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { ResolvedExerciseMeta, Workout } from '@/types/models';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';

export interface PlansScreenProps {
  navigation?: {
    navigate: (route: 'WorkoutExercises', params: { workoutId: string }) => void;
  };
  onOpenWorkoutExercises?: (workoutId: string) => void;
}

export function PlansScreen({
  navigation,
  onOpenWorkoutExercises
}: PlansScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const activePlan = store.getActivePlan();
  const plans = snap.state.plans;
  const workouts = activePlan?.workouts || [];

  const [planPickerOpen, setPlanPickerOpen] = useState(false);
  const [planModalState, setPlanModalState] = useState<{ visible: boolean; rename: boolean }>({
    visible: false,
    rename: false
  });
  const [workoutModalState, setWorkoutModalState] = useState<{ visible: boolean; workoutId?: string }>({
    visible: false
  });
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [detailExercise, setDetailExercise] = useState<ResolvedExerciseMeta | null>(null);
  const [deletePlanConfirm, setDeletePlanConfirm] = useState(false);
  const [deleteWorkoutTarget, setDeleteWorkoutTarget] = useState<Workout | null>(null);

  const openExercises = (workoutId: string): void => {
    store.setUI({ editingWorkoutId: workoutId });
    if (onOpenWorkoutExercises) onOpenWorkoutExercises(workoutId);
    else if (navigation) navigation.navigate('WorkoutExercises', { workoutId });
  };

  const handleSelectPlan = (planId: string): void => {
    store.state.activePlanId = planId;
    setPlanPickerOpen(false);
    showToast('Ficha ativa alterada!');
    store.persist({ render: true });
  };

  const handleConfirmDeletePlan = (): void => {
    if (plans.length <= 1) {
      setDeletePlanConfirm(false);
      return;
    }
    store.state.plans = store.state.plans.filter((p) => p.id !== activePlan.id);
    store.state.activePlanId = store.state.plans[0].id;
    setDeletePlanConfirm(false);
    showToast('Ficha excluída.');
    store.persist({ render: true });
  };

  const handleDuplicateWorkout = (orig: Workout): void => {
    const copy = JSON.parse(JSON.stringify(orig)) as Workout;
    copy.id = uid('w');
    copy.name = `${orig.name} (cópia)`;
    copy.days = [];
    copy.exercises = (copy.exercises || []).map((ex) => ({ ...ex, id: uid('ex') }));
    activePlan.workouts.push(copy);
    activePlan.updatedAt = new Date().toISOString();
    showToast('Treino duplicado!');
    store.persist({ render: true });
  };

  const handleConfirmDeleteWorkout = (): void => {
    if (!deleteWorkoutTarget) return;
    activePlan.workouts = activePlan.workouts.filter((w) => w.id !== deleteWorkoutTarget.id);
    activePlan.updatedAt = new Date().toISOString();
    setDeleteWorkoutTarget(null);
    showToast('Treino excluído.');
    store.persist({ render: true });
  };

  const plannedDays = new Set(workouts.flatMap((w) => w.days || []));
  const restEntries = WEEK_ORDER
    .filter((d) => !plannedDays.has(d) && Boolean(activePlan?.restDays?.[d]))
    .map((d) => ({ day: d, note: activePlan.restDays?.[d] || '' }));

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
          <View style={styles.headerTextWrap}>
            <Text style={styles.pageTitle}>Fichas</Text>
            <Text style={styles.pageSubtitle}>Gerencie seus treinos e dias</Text>
          </View>
          <View style={styles.headerActions}>
            <Button
              label="Catálogo"
              variant="secondary"
              size="sm"
              onPress={() => setCatalogOpen(true)}
            />
            <Button
              label="+ Treino"
              variant="primary"
              size="sm"
              onPress={() => setWorkoutModalState({ visible: true })}
            />
          </View>
        </View>

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabelText}>Ficha ativa</Text>
            <Badge label={`${plans.length} salva(s)`} />
          </View>

          <TouchableOpacity
            style={styles.planSelector}
            onPress={() => setPlanPickerOpen(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Selecionar ficha ativa: ${activePlan?.name || ''}`}
          >
            <Text style={styles.planSelectorText} numberOfLines={1}>
              {activePlan?.name || 'Selecionar ficha'}
            </Text>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M6 9l6 6 6-6"
                stroke={colors.textMuted}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>

          <View style={styles.planActionsRow}>
            <Button
              label="Salvar como ficha"
              variant="secondary"
              size="sm"
              onPress={() => setPlanModalState({ visible: true, rename: false })}
            />
            <Button
              label="Renomear"
              variant="secondary"
              size="sm"
              onPress={() => setPlanModalState({ visible: true, rename: true })}
            />
            <Button
              label="Excluir ficha"
              variant="danger"
              size="sm"
              disabled={plans.length <= 1}
              onPress={() => setDeletePlanConfirm(true)}
            />
          </View>
        </Card>

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabelText}>Treinos da ficha</Text>
            <Text style={[styles.countText, styles.tabular]}>{workouts.length} treino(s)</Text>
          </View>

          {workouts.length === 0 ? (
            <EmptyState
              title="Nenhum treino nesta ficha"
              description="Crie um novo treino para começar a adicionar exercícios."
              actionLabel="+ Criar treino"
              onAction={() => setWorkoutModalState({ visible: true })}
            />
          ) : (
            <View style={styles.workoutsList}>
              {workouts.map((w) => {
                const daysText = (w.days || []).length
                  ? w.days.map((d) => DAY_NAMES_SHORT[d]).join(', ')
                  : 'Sem dia fixo';
                const setsCount = (w.exercises || []).reduce((acc, e) => acc + (Number(e.sets) || 1), 0);
                return (
                  <View key={w.id} style={styles.workoutCard}>
                    <View style={styles.workoutCardTop}>
                      <View style={styles.workoutCardInfo}>
                        <Text style={styles.workoutCardTitle}>{w.name}</Text>
                        <Text style={styles.workoutCardMeta}>
                          {daysText} · {(w.exercises || []).length} exercício(s) · {setsCount} séries
                        </Text>
                        {w.notes ? (
                          <Text style={styles.workoutCardNotes} numberOfLines={2}>
                            {w.notes}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.workoutCardActions}>
                      <Button
                        label="Exercícios"
                        variant="primary"
                        size="sm"
                        onPress={() => openExercises(w.id)}
                      />
                      <Button
                        label="Editar"
                        variant="secondary"
                        size="sm"
                        onPress={() => setWorkoutModalState({ visible: true, workoutId: w.id })}
                      />
                      <Button
                        label="Duplicar"
                        variant="secondary"
                        size="sm"
                        onPress={() => handleDuplicateWorkout(w)}
                      />
                      <TouchableOpacity
                        style={styles.deleteWorkoutBtn}
                        onPress={() => setDeleteWorkoutTarget(w)}
                        accessibilityRole="button"
                        accessibilityLabel={`Excluir treino ${w.name}`}
                      >
                        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M18 6L6 18M6 6l12 12"
                            stroke={colors.dangerText}
                            strokeWidth={2.2}
                            strokeLinecap="round"
                          />
                        </Svg>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {restEntries.length > 0 ? (
            <View style={styles.restSection}>
              <Text style={styles.restSectionTitle}>Dias de descanso e cardio</Text>
              <View style={styles.restList}>
                {restEntries.map((item) => (
                  <View key={item.day} style={styles.restRow}>
                    <Badge label={DAY_NAMES_SHORT[item.day]} variant="accent" />
                    <Text style={styles.restNote}>{item.note}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </Card>
      </ScrollView>

      <BottomSheetModal
        visible={planPickerOpen}
        title="Selecionar ficha ativa"
        onClose={() => setPlanPickerOpen(false)}
      >
        <View style={styles.pickerList}>
          {plans.map((p) => {
            const isSelected = p.id === activePlan?.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                onPress={() => handleSelectPlan(p.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.pickerItemInfo}>
                  <Text style={styles.pickerItemTitle}>{p.name}</Text>
                  <Text style={styles.pickerItemMeta}>
                    {(p.workouts || []).length} treino(s)
                  </Text>
                </View>
                {isSelected ? <Badge label="Ativa" variant="primary" /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheetModal>

      <PlanFormModal
        visible={planModalState.visible}
        rename={planModalState.rename}
        onClose={() => setPlanModalState({ visible: false, rename: false })}
        onSaved={() => setPlanModalState({ visible: false, rename: false })}
      />

      <WorkoutFormModal
        visible={workoutModalState.visible}
        workoutId={workoutModalState.workoutId}
        onClose={() => setWorkoutModalState({ visible: false })}
        onSaved={() => setWorkoutModalState({ visible: false })}
      />

      <ExercisePickerModal
        visible={catalogOpen}
        title="Catálogo de exercícios"
        onSelect={(chosen) => {
          setCatalogOpen(false);
          setDetailExercise(chosen);
        }}
        onClose={() => setCatalogOpen(false)}
      />

      <ExerciseDetailModal
        visible={detailExercise !== null}
        exercise={detailExercise}
        initialTab="howto"
        onBack={() => {
          setDetailExercise(null);
          setCatalogOpen(true);
        }}
        onClose={() => setDetailExercise(null)}
      />

      <ConfirmDialog
        visible={deletePlanConfirm}
        title="Excluir ficha salva?"
        message={`Deseja excluir a ficha "${activePlan?.name || ''}"? O histórico de sessões concluídas será mantido.`}
        confirmText="Excluir ficha"
        danger
        onConfirm={handleConfirmDeletePlan}
        onCancel={() => setDeletePlanConfirm(false)}
      />

      <ConfirmDialog
        visible={deleteWorkoutTarget !== null}
        title="Excluir treino?"
        message={`Tem certeza que deseja excluir "${deleteWorkoutTarget?.name || ''}" da ficha atual? Seu histórico passado não será apagado.`}
        confirmText="Excluir treino"
        danger
        onConfirm={handleConfirmDeleteWorkout}
        onCancel={() => setDeleteWorkoutTarget(null)}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xs
  },
  headerTextWrap: {
    flexShrink: 1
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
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
    letterSpacing: 0.6
  },
  countText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  planSelector: {
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  planSelectorText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    flex: 1
  },
  planActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  workoutsList: {
    gap: spacing.sm
  },
  workoutCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md
  },
  workoutCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  workoutCardInfo: {
    flex: 1,
    minWidth: 0
  },
  workoutCardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700'
  },
  workoutCardMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 3
  },
  workoutCardNotes: {
    color: colors.textSubtle,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17
  },
  workoutCardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm
  },
  deleteWorkoutBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto'
  },
  restSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm
  },
  restSectionTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  restList: {
    gap: spacing.sm
  },
  restRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  restNote: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    flex: 1
  },
  pickerList: {
    gap: spacing.sm
  },
  pickerItem: {
    minHeight: TOUCH_TARGET + 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  pickerItemActive: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft
  },
  pickerItemInfo: {
    flex: 1,
    minWidth: 0
  },
  pickerItemTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  pickerItemMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
