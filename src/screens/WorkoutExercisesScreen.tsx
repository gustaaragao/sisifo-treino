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
  ExerciseFormModal,
  ExercisePickerModal
} from '@/components/modals';
import { Button, Card, ConfirmDialog, EmptyState } from '@/components/ui';
import { DAY_NAMES_FULL } from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { ExerciseTemplate, ResolvedExerciseMeta } from '@/types/models';
import { formatExerciseMetaLine, resolveExerciseMetadata } from '@/utils/catalog-query';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';

export interface WorkoutExercisesScreenProps {
  workoutId?: string;
  route?: { params?: { workoutId: string } };
  navigation?: { goBack: () => void };
  onBack?: () => void;
}

export function WorkoutExercisesScreen({
  workoutId: propWorkoutId,
  route,
  navigation,
  onBack
}: WorkoutExercisesScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const workoutId = propWorkoutId || route?.params?.workoutId || snap.ui.editingWorkoutId || '';
  const activePlan = store.getActivePlan();
  const workout = activePlan?.workouts.find((w) => w.id === workoutId) || null;

  const [pickerVisible, setPickerVisible] = useState(false);
  const [detailExercise, setDetailExercise] = useState<ExerciseTemplate | ResolvedExerciseMeta | null>(null);
  const [editingExercise, setEditingExercise] = useState<ExerciseTemplate | null | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<ExerciseTemplate | null>(null);

  const handleBack = (): void => {
    store.setUI({ editingWorkoutId: null });
    if (onBack) onBack();
    else if (navigation) navigation.goBack();
  };

  if (!workout) {
    return (
      <View style={styles.screen}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs }]}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 18L9 12L15 6"
                stroke={colors.text}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Exercícios</Text>
        </View>
        <View style={styles.missingWrap}>
          <EmptyState
            title="Treino não encontrado"
            description="Este treino pode ter sido excluído ou movido."
            actionLabel="Voltar para Fichas"
            onAction={handleBack}
          />
        </View>
      </View>
    );
  }

  const daysText = (workout.days || []).length
    ? workout.days.map((d) => DAY_NAMES_FULL[d]).join(', ')
    : 'Nenhum dia associado';

  const handleMoveExercise = (idx: number, dir: -1 | 1): void => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= workout.exercises.length) return;
    const [moved] = workout.exercises.splice(idx, 1);
    workout.exercises.splice(targetIdx, 0, moved);
    activePlan.updatedAt = new Date().toISOString();
    showToast('Ordem salva!');
    store.persist({ render: true });
  };

  const handlePickFromLibrary = (chosen: ResolvedExerciseMeta): void => {
    setPickerVisible(false);
    const newEx: ExerciseTemplate = {
      id: uid('ex'),
      catalogId: chosen.catalogId,
      name: chosen.name,
      primaryMuscle: chosen.primaryMuscle || undefined,
      secondaryMuscles: chosen.secondaryMuscles?.length ? [...chosen.secondaryMuscles] : undefined,
      equipment: chosen.equipment || undefined,
      type: chosen.type === 'timed' ? 'timed' : 'strength',
      sets: chosen.type === 'timed' ? 1 : 3,
      reps: chosen.type === 'timed' ? (chosen.durationUnit === 'min' ? '20-30' : '30-60') : '8-12',
      durationUnit: chosen.durationUnit === 'min' ? 'min' : 's',
      rest: Number(chosen.defaultRest) || snap.state.settings.defaultRest || 90,
      notes: ''
    };
    workout.exercises.push(newEx);
    activePlan.updatedAt = new Date().toISOString();
    store.registerExerciseInLibrary(newEx);
    store.persist({ render: true });
    showToast(`"${newEx.name}" adicionado ao treino!`);
  };

  const handleConfirmDelete = (): void => {
    if (!deleteTarget) return;
    workout.exercises = workout.exercises.filter((e) => e.id !== deleteTarget.id);
    activePlan.updatedAt = new Date().toISOString();
    setDeleteTarget(null);
    store.persist({ render: true });
    showToast('Exercício removido.');
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Voltar para Fichas"
        >
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={colors.text}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>{workout.name}</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>{daysText}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) + 48 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topActions}>
          <Button
            label="Da biblioteca"
            variant="primary"
            size="sm"
            style={styles.actionFlex}
            onPress={() => setPickerVisible(true)}
          />
          <Button
            label="+ Personalizado"
            variant="secondary"
            size="sm"
            style={styles.actionFlex}
            onPress={() => setEditingExercise(null)}
          />
        </View>

        {workout.exercises.length === 0 ? (
          <Card>
            <EmptyState
              title="Treino sem exercícios"
              description="Adicione exercícios da biblioteca visual ou crie um exercício personalizado."
              actionLabel="Abrir biblioteca"
              onAction={() => setPickerVisible(true)}
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {workout.exercises.map((ex, idx) => {
              const metaLine = formatExerciseMetaLine(
                resolveExerciseMetadata(ex, snap.state.exerciseLibrary)
              );
              const isFirst = idx === 0;
              const isLast = idx === workout.exercises.length - 1;

              return (
                <Card key={ex.id} style={styles.itemCard}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{ex.name}</Text>
                    {metaLine ? <Text style={styles.itemMetaLine}>{metaLine}</Text> : null}
                    <Text style={[styles.itemDetails, styles.tabular]}>
                      {ex.sets}× {ex.reps} ·{' '}
                      {ex.type === 'timed' ? `Tempo (${ex.durationUnit})` : 'Carga e reps'} ·
                      Descanso {ex.rest}s
                    </Text>
                    {ex.notes ? <Text style={styles.itemNotes}>{ex.notes}</Text> : null}
                  </View>

                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      style={styles.miniIconBtn}
                      onPress={() => setDetailExercise(ex)}
                      accessibilityRole="button"
                      accessibilityLabel={`Como fazer ${ex.name}`}
                    >
                      <Text style={styles.miniIconText}>i</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.miniIconBtn, isFirst && styles.miniIconBtnDisabled]}
                      disabled={isFirst}
                      onPress={() => handleMoveExercise(idx, -1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Subir ${ex.name}`}
                    >
                      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M12 19V5M5 12l7-7 7 7"
                          stroke={isFirst ? colors.textSubtle : colors.text}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.miniIconBtn, isLast && styles.miniIconBtnDisabled]}
                      disabled={isLast}
                      onPress={() => handleMoveExercise(idx, 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Descer ${ex.name}`}
                    >
                      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M12 5v14M19 12l-7 7-7-7"
                          stroke={isLast ? colors.textSubtle : colors.text}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.miniIconBtn}
                      onPress={() => setEditingExercise(ex)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${ex.name}`}
                    >
                      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"
                          stroke={colors.text}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.miniIconBtn, styles.miniIconBtnDanger]}
                      onPress={() => setDeleteTarget(ex)}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${ex.name}`}
                    >
                      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M18 6L6 18M6 6l12 12"
                          stroke={colors.dangerText}
                          strokeWidth={2.2}
                          strokeLinecap="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ExercisePickerModal
        visible={pickerVisible}
        title="Adicionar exercício da biblioteca"
        onSelect={handlePickFromLibrary}
        onCreateCustom={() => {
          setPickerVisible(false);
          setEditingExercise(null);
        }}
        onClose={() => setPickerVisible(false)}
      />

      <ExerciseDetailModal
        visible={detailExercise !== null}
        exercise={detailExercise}
        initialTab="howto"
        onClose={() => setDetailExercise(null)}
      />

      <ExerciseFormModal
        visible={editingExercise !== undefined}
        workoutId={workout.id}
        exercise={editingExercise || undefined}
        onClose={() => setEditingExercise(undefined)}
        onSaved={() => setEditingExercise(undefined)}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Remover exercício?"
        message={`Deseja remover "${deleteTarget?.name || ''}" deste treino? Seu histórico passado será mantido.`}
        confirmText="Remover"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgElevated
  },
  iconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800'
  },
  headerSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  missingWrap: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: 'center'
  },
  content: {
    padding: spacing.xl,
    gap: spacing.md
  },
  topActions: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  actionFlex: {
    flex: 1
  },
  list: {
    gap: spacing.sm
  },
  itemCard: {
    gap: spacing.sm
  },
  itemInfo: {
    gap: 2
  },
  itemName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700'
  },
  itemMetaLine: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600'
  },
  itemDetails: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  itemNotes: {
    color: colors.accent,
    fontSize: 12,
    marginTop: 3
  },
  itemActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border
  },
  miniIconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  miniIconBtnDisabled: {
    opacity: 0.4
  },
  miniIconBtnDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder
  },
  miniIconText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800'
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
