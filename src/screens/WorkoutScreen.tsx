import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseCard } from '@/components/ExerciseCard';
import {
  ExerciseDetailModal,
  ExercisePickerModal,
  PlateCalculatorModal
} from '@/components/modals';
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  EmptyState
} from '@/components/ui';
import {
  DAY_NAMES_SHORT,
  REST_PRESETS,
  RIR_OPTIONS,
  SET_TYPE_META,
  WEIGHT_STEP_OPTIONS
} from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { restTimer } from '@/services/rest-timer';
import {
  addExerciseToActiveSession,
  addSetToExercise,
  applyProgressionSuggestion,
  applyWeightToExerciseSets,
  commitFinishedSession,
  copySetValuesToPending,
  discardActiveSession,
  getRunningStopwatches,
  hasActiveSessionStructureChanged,
  insertWarmupSetsForExercise,
  moveExerciseInActiveSession,
  removeExerciseFromActiveSession,
  removeSetFromExercise,
  replaceExerciseInActiveSession,
  setExerciseSetRir,
  setExerciseSetType,
  startEmptySession,
  startSessionNow,
  stepSetField,
  toggleExerciseStopwatch,
  toggleSetCompleted,
  updateExerciseNote,
  updateExerciseRest,
  updateSetField
} from '@/services/workout-session';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type {
  ResolvedExerciseMeta,
  SessionExercise,
  SetType,
  Workout
} from '@/types/models';
import { resolveExerciseMetadata, resolveMuscleFilterChipId } from '@/utils/catalog-query';
import { triggerHaptic } from '@/utils/feedback';
import { formatClock, formatDurationHuman, formatNumber, formatVolume } from '@/utils/format';
import { showToast } from '@/utils/toast';
import { computeSessionStats, isWarmupSet, normalizeSetType } from '@/utils/workout-math';

interface SetCoord {
  exIdx: number;
  setIdx: number;
}

interface PickerState {
  visible: boolean;
  replaceIndex: number | null;
  title: string;
  initialMuscleFilter: string;
  excludeName?: string;
}

export function WorkoutScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const sess = snap.state.activeSession;
  const settings = snap.state.settings;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [, setStopwatchTick] = useState(0);

  // Modals & bottom sheets
  const [stepSheetOpen, setStepSheetOpen] = useState(false);
  const [setTypeTarget, setSetTypeTarget] = useState<SetCoord | null>(null);
  const [rirTarget, setRirTarget] = useState<SetCoord | null>(null);
  const [pinnedNoteExIdx, setPinnedNoteExIdx] = useState<number | null>(null);
  const [pinnedNoteDraft, setPinnedNoteDraft] = useState('');

  const [restExIdx, setRestExIdx] = useState<number | null>(null);
  const [restDraft, setRestDraft] = useState('90');
  const [restSaveToPlan, setRestSaveToPlan] = useState(false);

  const [menuExIdx, setMenuExIdx] = useState<number | null>(null);
  const [finishSheetOpen, setFinishSheetOpen] = useState(false);
  const [syncPlanChecked, setSyncPlanChecked] = useState(false);

  const [quickCustomOpen, setQuickCustomOpen] = useState(false);
  const [quickCustomReplaceIdx, setQuickCustomReplaceIdx] = useState<number | null>(null);
  const [quickCustomName, setQuickCustomName] = useState('');
  const [quickCustomSets, setQuickCustomSets] = useState('3');
  const [quickCustomReps, setQuickCustomReps] = useState('8-12');

  const [pickerState, setPickerState] = useState<PickerState>({
    visible: false,
    replaceIndex: null,
    title: 'Adicionar exercício',
    initialMuscleFilter: 'all'
  });
  const [detailExercise, setDetailExercise] = useState<SessionExercise | ResolvedExerciseMeta | null>(null);
  const [plateCalcState, setPlateCalcState] = useState<{
    visible: boolean;
    exIdx: number | null;
    initialWeight: number;
  }>({ visible: false, exIdx: null, initialWeight: 0 });

  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [confirmEmptyFinishOpen, setConfirmEmptyFinishOpen] = useState(false);
  const [confirmRemoveExIdx, setConfirmRemoveExIdx] = useState<number | null>(null);

  // Relógio ao vivo da sessão
  useEffect(() => {
    if (!sess) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [sess?.id]);

  // Tick de cronômetros de exercícios timed
  useEffect(() => {
    if (!sess) return undefined;
    const id = setInterval(() => {
      const runningMap = getRunningStopwatches();
      let changed = false;
      runningMap.forEach((sw, key) => {
        if (!sw.running) return;
        const [exIdxStr, setIdxStr] = key.split('_');
        const exIdx = Number(exIdxStr);
        const setIdx = Number(setIdxStr);
        const ex = store.state.activeSession?.exercises?.[exIdx];
        const st = ex?.sets?.[setIdx];
        if (!ex || !st) {
          sw.running = false;
          return;
        }
        const elapsedSec = Math.max(0, Math.floor((Date.now() - sw.startedAt) / 1000));
        const nextVal = ex.durationUnit === 'min'
          ? Math.round((elapsedSec / 60) * 10) / 10
          : elapsedSec;
        if (st.duration !== nextVal) {
          st.duration = nextVal;
          changed = true;
        }
      });
      if (changed) {
        store.persist({ render: false });
        setStopwatchTick((t) => t + 1);
      }
    }, 500);
    return () => clearInterval(id);
  }, [sess?.id]);

  const stats = useMemo(() => {
    if (!sess) return null;
    return computeSessionStats(sess, sess.unit);
  }, [sess, snap.version]);

  if (!sess) {
    const workouts = store.getWorkouts();
    const todayDay = new Date().getDay();
    const todayWorkout = workouts.find((w) => (w.days || []).includes(todayDay));

    const handleStart = (workout: Workout): void => {
      startSessionNow(workout);
      showToast(`Treino "${workout.name}" iniciado!`);
    };

    const handleStartEmpty = (): void => {
      startEmptySession();
      showToast('Treino livre iniciado!');
    };

    return (
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={[
            styles.emptyScrollContent,
            { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm, paddingBottom: 112 }
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.idleHeader}>
            <Text style={styles.idleTitle}>Modo Treino</Text>
            <Text style={styles.idleSubtitle}>Escolha um treino para começar a registrar</Text>
          </View>

          <Card>
            <EmptyState
              title="Nenhum treino em andamento"
              message="Suas séries são salvas automaticamente a cada marcação, sem risco de perder dados."
            />
            {todayWorkout ? (
              <Button
                title={`Iniciar treino de hoje: ${todayWorkout.name}`}
                variant="primary"
                block
                onPress={() => handleStart(todayWorkout)}
                style={styles.idleBtnGap}
              />
            ) : null}
            <Button
              title="+ Iniciar treino livre (montar na hora)"
              variant="secondary"
              block
              onPress={handleStartEmpty}
              style={styles.idleBtnGap}
            />

            {workouts.length > 0 ? (
              <View style={styles.idleList}>
                <Text style={styles.idleListTitle}>Ou escolha da ficha ativa</Text>
                {workouts.map((w) => {
                  const daysLabel = (w.days || []).length
                    ? w.days.map((d) => DAY_NAMES_SHORT[d]).join(', ')
                    : 'Sem dia fixo';
                  return (
                    <TouchableOpacity
                      key={w.id}
                      style={styles.idleWorkoutRow}
                      activeOpacity={0.75}
                      onPress={() => handleStart(w)}
                      accessibilityRole="button"
                    >
                      <View style={styles.idleWorkoutInfo}>
                        <Text style={styles.idleWorkoutName} numberOfLines={1}>{w.name}</Text>
                        <Text style={styles.idleWorkoutMeta}>
                          {daysLabel} · {(w.exercises || []).length} exercício(s)
                        </Text>
                      </View>
                      <Badge label="Iniciar" variant="primary" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </Card>
        </ScrollView>
      </View>
    );
  }

  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(sess.startedAt).getTime()) / 1000));
  const currentUnit = sess.unit || settings.unit;
  const weightStep = settings.weightStep || 2.5;
  const effortScale = settings.effortScale || 'rir';

  const openPinnedNoteSheet = (exIdx: number): void => {
    const ex = sess.exercises[exIdx];
    if (!ex) return;
    setPinnedNoteDraft(store.getExercisePinnedNote(ex.name));
    setPinnedNoteExIdx(exIdx);
  };

  const openRestSheet = (exIdx: number): void => {
    const ex = sess.exercises[exIdx];
    if (!ex) return;
    setRestDraft(String(ex.rest ?? settings.defaultRest ?? 90));
    setRestSaveToPlan(false);
    setRestExIdx(exIdx);
  };

  const openQuickCustom = (replaceIdx: number | null, initialName = ''): void => {
    setQuickCustomReplaceIdx(replaceIdx);
    setQuickCustomName(initialName);
    setQuickCustomSets('3');
    setQuickCustomReps('8-12');
    setQuickCustomOpen(true);
  };

  const handleRequestFinish = (): void => {
    if (!stats || stats.completedSets === 0) {
      setConfirmEmptyFinishOpen(true);
      return;
    }
    setSyncPlanChecked(false);
    setFinishSheetOpen(true);
  };

  const handleConfirmFinish = (syncPlan: boolean): void => {
    setFinishSheetOpen(false);
    setConfirmEmptyFinishOpen(false);
    commitFinishedSession({ syncPlan });
    if (settings.vibrationEnabled) triggerHaptic('success');
    showToast(syncPlan ? 'Treino salvo e ficha atualizada!' : 'Treino salvo no histórico!');
  };

  const handleConfirmDiscard = (): void => {
    setConfirmDiscardOpen(false);
    discardActiveSession();
    showToast('Treino descartado.');
  };

  const activeSetTypeEx = setTypeTarget ? sess.exercises[setTypeTarget.exIdx] : null;
  const activeSetTypeObj = activeSetTypeEx && setTypeTarget ? activeSetTypeEx.sets[setTypeTarget.setIdx] : null;
  const currentSetType: SetType = normalizeSetType(activeSetTypeObj?.setType);
  const hasPendingAfter = Boolean(
    activeSetTypeEx && setTypeTarget
      && activeSetTypeEx.sets.slice(setTypeTarget.setIdx + 1).some((s) => !s.completed && !isWarmupSet(s))
  );

  const activeRirEx = rirTarget ? sess.exercises[rirTarget.exIdx] : null;
  const activeRirObj = activeRirEx && rirTarget ? activeRirEx.sets[rirTarget.setIdx] : null;
  const currentRirVal = activeRirObj?.rir !== undefined && activeRirObj?.rir !== null
    ? Number(activeRirObj.rir)
    : null;

  const restEx = restExIdx !== null ? sess.exercises[restExIdx] : null;
  const menuEx = menuExIdx !== null ? sess.exercises[menuExIdx] : null;
  const pinnedEx = pinnedNoteExIdx !== null ? sess.exercises[pinnedNoteExIdx] : null;
  const structureChanged = hasActiveSessionStructureChanged();

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header fixo da sessão ativa */}
      <View style={[styles.stickyHeader, { paddingTop: Math.max(insets.top, spacing.sm) + 4 }]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.sessionTitle} numberOfLines={1}>{sess.workoutName}</Text>
            <View style={styles.headerMetaRow}>
              <Text style={[styles.headerMetaClock, styles.tabular]}>{formatClock(elapsedSec)}</Text>
              <Text style={styles.headerMetaDot}>·</Text>
              <Text style={[styles.headerMetaText, styles.tabular]}>
                {stats?.completedSets ?? 0}/{stats?.totalSets ?? 0} séries
              </Text>
              <Text style={styles.headerMetaDot}>·</Text>
              <Text style={[styles.headerMetaText, styles.tabular]}>
                {formatVolume(stats?.totalVolume ?? 0, currentUnit)}
              </Text>
            </View>
          </View>
          <View style={styles.headerBtns}>
            <Button
              title="Descartar"
              variant="danger"
              size="sm"
              onPress={() => setConfirmDiscardOpen(true)}
            />
            <Button
              title="Finalizar"
              variant="primary"
              size="sm"
              onPress={handleRequestFinish}
            />
          </View>
        </View>

        <View style={styles.stepChipRow}>
          <TouchableOpacity
            style={styles.stepChip}
            onPress={() => setStepSheetOpen(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Passo de carga atual: mais ou menos ${formatNumber(weightStep)} ${currentUnit}`}
          >
            <Text style={[styles.stepChipText, styles.tabular]}>
              Passo carga: ±{formatNumber(weightStep)} {currentUnit}
            </Text>
          </TouchableOpacity>
          {(stats?.prCount ?? 0) > 0 ? (
            <Badge label={`${stats?.prCount} PR`} variant="gold" />
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.cardsContent,
          { paddingBottom: 140 }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {sess.exercises.length === 0 ? (
          <Card>
            <EmptyState
              title="Treino livre vazio"
              message="Adicione exercícios da biblioteca ou crie um personalizado para começar."
              actionTitle="+ Adicionar exercício"
              onAction={() => setPickerState({
                visible: true,
                replaceIndex: null,
                title: 'Adicionar exercício ao treino',
                initialMuscleFilter: 'all'
              })}
            />
          </Card>
        ) : (
          sess.exercises.map((ex, exIdx) => (
            <ExerciseCard
              key={`${ex.exerciseId}-${exIdx}`}
              exercise={ex}
              exIdx={exIdx}
              expanded={sess.expandedIndex === exIdx}
              unit={currentUnit}
              weightStep={weightStep}
              effortScale={effortScale}
              sessions={snap.state.sessions}
              currentSessionId={sess.id}
              exerciseLibrary={snap.state.exerciseLibrary}
              onToggleExpand={() => {
                if (!store.state.activeSession) return;
                store.state.activeSession.expandedIndex =
                  store.state.activeSession.expandedIndex === exIdx ? -1 : exIdx;
                store.persist({ render: true });
              }}
              onUpdateSetField={(sIdx, field, val) => {
                updateSetField(exIdx, sIdx, field, val);
              }}
              onStepSetField={(sIdx, field, delta) => {
                triggerHaptic('light');
                stepSetField(exIdx, sIdx, field, delta);
              }}
              onToggleSetCompleted={(sIdx) => {
                const res = toggleSetCompleted(exIdx, sIdx);
                if (!res) return;
                if (res.gotPR) {
                  triggerHaptic('success');
                  showToast('Novo recorde pessoal nesta série!');
                } else if (res.completed) {
                  triggerHaptic('medium');
                  if (res.restSkipped === 'dropset') {
                    showToast('Drop set: descanso automático pulado.');
                  }
                }
              }}
              onToggleStopwatch={(sIdx) => {
                const running = toggleExerciseStopwatch(exIdx, sIdx);
                triggerHaptic('light');
                if (running) showToast('Cronômetro iniciado.');
              }}
              onAddSet={() => {
                addSetToExercise(exIdx);
                showToast('Série adicionada.');
              }}
              onRemoveSet={(sIdx) => {
                if (removeSetFromExercise(exIdx, sIdx)) {
                  showToast('Série removida.');
                }
              }}
              onPickSetType={(sIdx) => setSetTypeTarget({ exIdx, setIdx: sIdx })}
              onPickSetRir={(sIdx) => setRirTarget({ exIdx, setIdx: sIdx })}
              onGenerateWarmup={() => {
                const res = insertWarmupSetsForExercise(exIdx);
                if (res.added > 0) {
                  showToast(`${res.added} série(s) de aquecimento inserida(s).`);
                } else if (res.reason === 'no-weight') {
                  showToast('Informe uma carga na primeira série válida primeiro.', true);
                } else {
                  showToast('Carga muito baixa para gerar aquecimento automático.', true);
                }
              }}
              onOpenPlateCalc={() => {
                const refSet = ex.sets.find((s) => !s.completed && s.setType !== 'warmup')
                  || ex.sets.find((s) => s.setType !== 'warmup')
                  || ex.sets[0];
                setPlateCalcState({ visible: true, exIdx, initialWeight: refSet?.weight || 0 });
              }}
              onEditRest={() => openRestSheet(exIdx)}
              onManualRest={() => {
                const target = sess.exercises[exIdx];
                if (!target) return;
                restTimer.start(target.rest || settings.defaultRest || 90, `Descanso · ${target.name}`);
                triggerHaptic('light');
              }}
              onOpenGuide={() => {
                const target = sess.exercises[exIdx];
                if (target) setDetailExercise(target);
              }}
              onOpenMenu={() => setMenuExIdx(exIdx)}
              onEditPinnedNote={() => openPinnedNoteSheet(exIdx)}
              onApplyProgression={(weight, reps) => {
                const count = applyProgressionSuggestion(exIdx, { weight, reps });
                if (count > 0) {
                  triggerHaptic('light');
                  showToast(`Sugestão aplicada em ${count} série(s) pendente(s)!`);
                }
              }}
              onUpdateNote={(text) => updateExerciseNote(exIdx, text)}
            />
          ))
        )}

        <View style={styles.addFooterRow}>
          <Button
            title="+ Adicionar exercício"
            variant="secondary"
            size="sm"
            style={styles.addFooterBtn}
            onPress={() => setPickerState({
              visible: true,
              replaceIndex: null,
              title: 'Adicionar exercício ao treino',
              initialMuscleFilter: 'all'
            })}
          />
          <Button
            title="+ Personalizado"
            variant="ghost"
            size="sm"
            onPress={() => openQuickCustom(null)}
          />
        </View>
      </ScrollView>

      {/* Bottom sheet: passo de carga */}
      <BottomSheetModal
        visible={stepSheetOpen}
        title={`Passo dos botões de carga (${currentUnit})`}
        onClose={() => setStepSheetOpen(false)}
      >
        <View style={styles.sheetList}>
          {WEIGHT_STEP_OPTIONS.map((opt) => {
            const isActive = Math.abs(weightStep - opt) < 0.01;
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.sheetOption, isActive && styles.sheetOptionActive]}
                onPress={() => {
                  store.state.settings.weightStep = opt;
                  store.persist({ render: true });
                  setStepSheetOpen(false);
                  showToast(`Passo ajustado para ±${formatNumber(opt)} ${currentUnit}.`);
                }}
              >
                <Text style={[styles.sheetOptionTitle, styles.tabular]}>
                  ±{formatNumber(opt)} {currentUnit}
                </Text>
                {isActive ? <Badge label="Atual" variant="primary" /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheetModal>

      {/* Bottom sheet: tipo de série */}
      <BottomSheetModal
        visible={setTypeTarget !== null}
        title="Tipo de série e atalhos"
        onClose={() => setSetTypeTarget(null)}
      >
        <View style={styles.sheetList}>
          {(Object.keys(SET_TYPE_META) as SetType[]).map((key) => {
            const meta = SET_TYPE_META[key];
            const isActive = currentSetType === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.sheetOption, isActive && styles.sheetOptionActive]}
                onPress={() => {
                  if (!setTypeTarget) return;
                  setExerciseSetType(setTypeTarget.exIdx, setTypeTarget.setIdx, key);
                  setSetTypeTarget(null);
                  showToast(`Série marcada como ${meta.label}.`);
                }}
              >
                <View style={styles.setTypePill}>
                  <Text style={styles.setTypePillText}>{meta.code || 'N'}</Text>
                </View>
                <View style={styles.sheetOptionBody}>
                  <Text style={styles.sheetOptionTitle}>{meta.label}</Text>
                  <Text style={styles.sheetOptionDesc}>{meta.desc}</Text>
                </View>
                {isActive ? <Badge label="Atual" variant="primary" /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
        {hasPendingAfter && setTypeTarget ? (
          <View style={styles.copyPendingWrap}>
            <Button
              title="Copiar valores desta série para as pendentes"
              variant="secondary"
              block
              onPress={() => {
                const count = copySetValuesToPending(setTypeTarget.exIdx, setTypeTarget.setIdx);
                setSetTypeTarget(null);
                if (count > 0) showToast(`Valores copiados para ${count} série(s) pendente(s).`);
              }}
            />
          </View>
        ) : null}
      </BottomSheetModal>

      {/* Bottom sheet: RIR / RPE */}
      <BottomSheetModal
        visible={rirTarget !== null}
        title={effortScale === 'rpe' ? 'Esforço (RPE)' : 'Repetições na reserva (RIR)'}
        onClose={() => setRirTarget(null)}
      >
        <Text style={styles.sheetHint}>
          Registre quão perto da falha muscular você chegou nesta série.
        </Text>
        <View style={styles.sheetList}>
          {RIR_OPTIONS.map((opt) => {
            const isActive = currentRirVal !== null && Math.abs(currentRirVal - opt.rir) < 0.01;
            const primaryLabel = effortScale === 'rpe' ? `RPE ${formatNumber(opt.rpe, 1)}` : opt.label;
            const secondaryLabel = effortScale === 'rpe' ? opt.label : `RPE ${formatNumber(opt.rpe, 1)}`;
            return (
              <TouchableOpacity
                key={opt.rir}
                style={[styles.sheetOption, isActive && styles.sheetOptionActive]}
                onPress={() => {
                  if (!rirTarget) return;
                  setExerciseSetRir(rirTarget.exIdx, rirTarget.setIdx, opt.rir);
                  setRirTarget(null);
                }}
              >
                <Badge label={primaryLabel} variant={isActive ? 'primary' : 'default'} />
                <View style={styles.sheetOptionBody}>
                  <Text style={styles.sheetOptionTitle}>{opt.desc}</Text>
                  <Text style={styles.sheetOptionDesc}>Equivalente a {secondaryLabel}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        {currentRirVal !== null && rirTarget ? (
          <View style={styles.copyPendingWrap}>
            <Button
              title="Limpar esforço"
              variant="secondary"
              size="sm"
              block
              onPress={() => {
                setExerciseSetRir(rirTarget.exIdx, rirTarget.setIdx, null);
                setRirTarget(null);
              }}
            />
          </View>
        ) : null}
      </BottomSheetModal>

      {/* Bottom sheet: Nota fixa */}
      <BottomSheetModal
        visible={pinnedNoteExIdx !== null && Boolean(pinnedEx)}
        title={`Nota fixa · ${pinnedEx?.name || ''}`}
        onClose={() => setPinnedNoteExIdx(null)}
      >
        <Text style={styles.sheetHint}>
          Ajuste de banco, pegada ou lembretes técnicos salvos para todos os próximos treinos deste exercício.
        </Text>
        <TextInput
          style={styles.textArea}
          value={pinnedNoteDraft}
          onChangeText={setPinnedNoteDraft}
          placeholder="Ex.: Banco furo 4, pegada neutra..."
          placeholderTextColor={colors.textSubtle}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.sheetBtnRow}>
          {pinnedEx && store.getExercisePinnedNote(pinnedEx.name) ? (
            <Button
              title="Remover"
              variant="danger"
              size="sm"
              onPress={() => {
                store.setExercisePinnedNote(pinnedEx, '');
                setPinnedNoteExIdx(null);
                showToast('Nota fixa removida.');
              }}
            />
          ) : null}
          <Button
            title="Cancelar"
            variant="secondary"
            size="sm"
            onPress={() => setPinnedNoteExIdx(null)}
          />
          <Button
            title="Salvar nota"
            variant="primary"
            size="sm"
            onPress={() => {
              if (!pinnedEx) return;
              store.setExercisePinnedNote(pinnedEx, pinnedNoteDraft);
              setPinnedNoteExIdx(null);
              showToast('Nota fixa salva!');
            }}
          />
        </View>
      </BottomSheetModal>

      {/* Bottom sheet: Descanso do exercício */}
      <BottomSheetModal
        visible={restExIdx !== null && Boolean(restEx)}
        title={`Descanso · ${restEx?.name || ''}`}
        onClose={() => setRestExIdx(null)}
      >
        <Text style={styles.sheetHint}>
          Escolha o tempo de descanso automático após cada série válida deste exercício.
        </Text>
        <View style={styles.presetChipsRow}>
          {REST_PRESETS.map((sec) => {
            const isActive = Number(restDraft) === sec;
            return (
              <TouchableOpacity
                key={sec}
                style={[styles.presetChip, isActive && styles.presetChipActive]}
                onPress={() => setRestDraft(String(sec))}
              >
                <Text style={[styles.presetChipText, isActive && styles.presetChipTextActive]}>
                  {sec === 0 ? 'Desligado' : `${sec}s`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.inputLabel}>Personalizado (segundos)</Text>
        <TextInput
          style={[styles.input, styles.tabular]}
          value={restDraft}
          onChangeText={setRestDraft}
          keyboardType="numeric"
          maxLength={3}
        />
        {sess.workoutId ? (
          <View style={styles.switchCheckRow}>
            <Text style={styles.switchCheckLabel}>Atualizar também o descanso padrão na ficha</Text>
            <Switch
              value={restSaveToPlan}
              onValueChange={setRestSaveToPlan}
              trackColor={{ false: colors.bgSurfaceHover, true: colors.primary }}
              thumbColor={colors.text}
            />
          </View>
        ) : null}
        <View style={styles.sheetBtnRow}>
          <Button
            title="Cancelar"
            variant="secondary"
            size="sm"
            onPress={() => setRestExIdx(null)}
          />
          <Button
            title="Aplicar"
            variant="primary"
            size="sm"
            onPress={() => {
              if (restExIdx === null) return;
              const val = Math.max(0, Math.floor(Number(restDraft) || 0));
              updateExerciseRest(restExIdx, val, { saveToPlan: restSaveToPlan });
              setRestExIdx(null);
              showToast(val > 0 ? `Descanso ajustado para ${val}s.` : 'Descanso automático desligado para este exercício.');
            }}
          />
        </View>
      </BottomSheetModal>

      {/* Bottom sheet: Menu de opções do exercício */}
      <BottomSheetModal
        visible={menuExIdx !== null && Boolean(menuEx)}
        title={menuEx?.name || 'Opções'}
        onClose={() => setMenuExIdx(null)}
      >
        <View style={styles.sheetList}>
          <TouchableOpacity
            style={styles.sheetOption}
            onPress={() => {
              if (menuExIdx === null || !menuEx) return;
              const idx = menuExIdx;
              const meta = resolveExerciseMetadata(menuEx, snap.state.exerciseLibrary);
              setMenuExIdx(null);
              setPickerState({
                visible: true,
                replaceIndex: idx,
                title: `Trocar ${menuEx.name}`,
                initialMuscleFilter: resolveMuscleFilterChipId(meta.primaryMuscle),
                excludeName: menuEx.name
              });
            }}
          >
            <View style={styles.sheetOptionBody}>
              <Text style={styles.sheetOptionTitle}>Trocar exercício (aparelho ocupado)</Text>
              <Text style={styles.sheetOptionDesc}>
                Abre sugestões do mesmo grupo muscular e puxa o último histórico
              </Text>
            </View>
          </TouchableOpacity>

          {menuExIdx !== null && menuExIdx > 0 ? (
            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                if (menuExIdx === null) return;
                moveExerciseInActiveSession(menuExIdx, -1);
                setMenuExIdx(null);
              }}
            >
              <Text style={styles.sheetOptionTitle}>Mover para cima</Text>
            </TouchableOpacity>
          ) : null}

          {menuExIdx !== null && menuExIdx < sess.exercises.length - 1 ? (
            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                if (menuExIdx === null) return;
                moveExerciseInActiveSession(menuExIdx, 1);
                setMenuExIdx(null);
              }}
            >
              <Text style={styles.sheetOptionTitle}>Mover para baixo</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.sheetOption, styles.sheetOptionDanger]}
            onPress={() => {
              if (menuExIdx === null || !menuEx) return;
              const idx = menuExIdx;
              const hasCompleted = menuEx.sets.some((s) => s.completed);
              setMenuExIdx(null);
              if (hasCompleted) {
                setConfirmRemoveExIdx(idx);
              } else {
                const name = menuEx.name;
                removeExerciseFromActiveSession(idx);
                showToast(`"${name}" removido do treino.`);
              }
            }}
          >
            <Text style={styles.sheetOptionDangerText}>Remover exercício do treino</Text>
          </TouchableOpacity>
        </View>
      </BottomSheetModal>

      {/* Bottom sheet: Finalizar treino */}
      <BottomSheetModal
        visible={finishSheetOpen}
        title="Finalizar treino?"
        onClose={() => setFinishSheetOpen(false)}
      >
        <View style={styles.finishStatsGrid}>
          <View style={styles.finishStatBox}>
            <Text style={styles.finishStatLabel}>Duração</Text>
            <Text style={[styles.finishStatVal, styles.tabular]}>
              {formatDurationHuman(Math.max(60, elapsedSec))}
            </Text>
          </View>
          <View style={styles.finishStatBox}>
            <Text style={styles.finishStatLabel}>Séries</Text>
            <Text style={[styles.finishStatVal, styles.tabular]}>
              {stats?.completedSets ?? 0}/{stats?.totalSets ?? 0}
            </Text>
          </View>
          <View style={styles.finishStatBox}>
            <Text style={styles.finishStatLabel}>Volume</Text>
            <Text style={[styles.finishStatVal, styles.tabular]}>
              {formatVolume(stats?.totalVolume ?? 0, currentUnit)}
            </Text>
          </View>
        </View>
        {(stats?.prCount ?? 0) > 0 ? (
          <View style={styles.prBadgeWrap}>
            <Badge label={`${stats?.prCount} recorde(s) pessoal(is) batido(s)!`} variant="gold" />
          </View>
        ) : null}
        {structureChanged ? (
          <View style={styles.switchCheckRow}>
            <Text style={styles.switchCheckLabel}>
              Atualizar a ficha original com os exercícios/séries alterados hoje
            </Text>
            <Switch
              value={syncPlanChecked}
              onValueChange={setSyncPlanChecked}
              trackColor={{ false: colors.bgSurfaceHover, true: colors.primary }}
              thumbColor={colors.text}
            />
          </View>
        ) : null}
        <Text style={styles.sheetHint}>
          O treino será salvo no seu histórico e os gráficos serão atualizados.
        </Text>
        <View style={styles.sheetBtnRow}>
          <Button
            title="Cancelar"
            variant="secondary"
            size="sm"
            onPress={() => setFinishSheetOpen(false)}
          />
          <Button
            title="Salvar treino"
            variant="primary"
            size="sm"
            onPress={() => handleConfirmFinish(syncPlanChecked)}
          />
        </View>
      </BottomSheetModal>

      {/* Bottom sheet: Exercício personalizado rápido */}
      <BottomSheetModal
        visible={quickCustomOpen}
        title={quickCustomReplaceIdx !== null ? 'Substituir por personalizado' : 'Novo exercício no treino'}
        onClose={() => setQuickCustomOpen(false)}
      >
        <Text style={styles.inputLabel}>Nome do exercício</Text>
        <TextInput
          style={styles.input}
          value={quickCustomName}
          onChangeText={setQuickCustomName}
          placeholder="Ex.: Elevação pélvica máquina"
          placeholderTextColor={colors.textSubtle}
        />
        <View style={styles.grid2}>
          <View style={styles.grid2Col}>
            <Text style={styles.inputLabel}>Séries</Text>
            <TextInput
              style={[styles.input, styles.tabular]}
              value={quickCustomSets}
              onChangeText={setQuickCustomSets}
              keyboardType="numeric"
              maxLength={2}
            />
          </View>
          <View style={styles.grid2Col}>
            <Text style={styles.inputLabel}>Faixa de reps</Text>
            <TextInput
              style={styles.input}
              value={quickCustomReps}
              onChangeText={setQuickCustomReps}
              placeholder="8-12"
              placeholderTextColor={colors.textSubtle}
            />
          </View>
        </View>
        <View style={styles.sheetBtnRow}>
          <Button
            title="Cancelar"
            variant="secondary"
            size="sm"
            onPress={() => setQuickCustomOpen(false)}
          />
          <Button
            title={quickCustomReplaceIdx !== null ? 'Substituir' : 'Adicionar'}
            variant="primary"
            size="sm"
            onPress={() => {
              const name = quickCustomName.trim();
              if (!name) {
                showToast('Informe o nome do exercício.', true);
                return;
              }
              const payload = {
                name,
                type: 'strength' as const,
                sets: Math.max(1, Number(quickCustomSets) || 3),
                reps: quickCustomReps.trim() || '8-12',
                rest: settings.defaultRest || 90
              };
              const replaceIdx = quickCustomReplaceIdx;
              setQuickCustomOpen(false);
              if (replaceIdx !== null) {
                replaceExerciseInActiveSession(replaceIdx, payload);
                showToast(`Exercício trocado para "${name}".`);
              } else {
                addExerciseToActiveSession(payload);
                showToast(`"${name}" adicionado ao treino!`);
              }
            }}
          />
        </View>
      </BottomSheetModal>

      <ExercisePickerModal
        visible={pickerState.visible}
        title={pickerState.title}
        initialMuscle={pickerState.initialMuscleFilter}
        onSelect={(chosen) => {
          const replaceIdx = pickerState.replaceIndex;
          setPickerState((p) => ({ ...p, visible: false }));
          if (replaceIdx !== null) {
            replaceExerciseInActiveSession(replaceIdx, chosen);
            showToast(`Exercício trocado para "${chosen.name}".`);
          } else {
            addExerciseToActiveSession(chosen);
            showToast(`"${chosen.name}" adicionado ao treino!`);
          }
        }}
        onCreateCustom={() => {
          const replaceIdx = pickerState.replaceIndex;
          setPickerState((p) => ({ ...p, visible: false }));
          openQuickCustom(replaceIdx);
        }}
        onClose={() => setPickerState((p) => ({ ...p, visible: false }))}
      />

      <ExerciseDetailModal
        visible={detailExercise !== null}
        exercise={detailExercise}
        initialTab="howto"
        onClose={() => setDetailExercise(null)}
      />

      <PlateCalculatorModal
        visible={plateCalcState.visible}
        initialWeight={plateCalcState.initialWeight}
        unit={currentUnit}
        exerciseName={plateCalcState.exIdx !== null ? sess.exercises[plateCalcState.exIdx]?.name : undefined}
        equipment={plateCalcState.exIdx !== null ? sess.exercises[plateCalcState.exIdx]?.equipment : undefined}
        onApply={(weight, { applyAll }) => {
          if (plateCalcState.exIdx !== null) {
            const count = applyWeightToExerciseSets(plateCalcState.exIdx, weight, { applyAll });
            if (count > 0) {
              showToast(`Carga ${formatNumber(weight)} ${currentUnit} aplicada em ${count} série(s).`);
            }
          }
          setPlateCalcState((p) => ({ ...p, visible: false }));
        }}
        onClose={() => setPlateCalcState((p) => ({ ...p, visible: false }))}
      />

      <ConfirmDialog
        visible={confirmDiscardOpen}
        title="Descartar treino atual?"
        message={`Todas as séries anotadas em "${sess.workoutName}" serão apagadas e não entrarão no histórico.`}
        confirmText="Descartar treino"
        danger
        onConfirm={handleConfirmDiscard}
        onCancel={() => setConfirmDiscardOpen(false)}
      />

      <ConfirmDialog
        visible={confirmEmptyFinishOpen}
        title="Nenhuma série concluída"
        message="Você ainda não marcou nenhuma série como concluída. Deseja finalizar e salvar mesmo assim?"
        confirmText="Salvar mesmo assim"
        onConfirm={() => handleConfirmFinish(false)}
        onCancel={() => setConfirmEmptyFinishOpen(false)}
      />

      <ConfirmDialog
        visible={confirmRemoveExIdx !== null}
        title="Remover exercício?"
        message={
          confirmRemoveExIdx !== null && sess.exercises[confirmRemoveExIdx]
            ? `Você já concluiu séries em "${sess.exercises[confirmRemoveExIdx].name}". Deseja remover mesmo assim?`
            : ''
        }
        confirmText="Remover"
        danger
        onConfirm={() => {
          if (confirmRemoveExIdx !== null) {
            const name = sess.exercises[confirmRemoveExIdx]?.name || 'Exercício';
            removeExerciseFromActiveSession(confirmRemoveExIdx);
            showToast(`"${name}" removido do treino.`);
          }
          setConfirmRemoveExIdx(null);
        }}
        onCancel={() => setConfirmRemoveExIdx(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg
  },
  emptyScrollContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md
  },
  idleHeader: {
    marginBottom: spacing.xs
  },
  idleTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4
  },
  idleSubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2
  },
  idleBtnGap: {
    marginTop: spacing.sm
  },
  idleList: {
    marginTop: spacing.lg,
    gap: spacing.sm
  },
  idleListTitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  idleWorkoutRow: {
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
  idleWorkoutInfo: {
    flex: 1,
    minWidth: 0
  },
  idleWorkoutName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  idleWorkoutMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  stickyHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.bgElevated,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0
  },
  sessionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800'
  },
  headerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    flexWrap: 'wrap'
  },
  headerMetaClock: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '800'
  },
  headerMetaDot: {
    color: colors.textSubtle,
    fontSize: 12
  },
  headerMetaText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  headerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  stepChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  stepChip: {
    minHeight: TOUCH_TARGET - 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center'
  },
  stepChipText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700'
  },
  cardsContent: {
    padding: spacing.lg,
    gap: spacing.md
  },
  addFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  addFooterBtn: {
    flex: 1
  },
  sheetList: {
    gap: spacing.sm
  },
  sheetOption: {
    minHeight: TOUCH_TARGET + 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  sheetOptionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  sheetOptionDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder
  },
  sheetOptionBody: {
    flex: 1,
    minWidth: 0
  },
  sheetOptionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  sheetOptionDesc: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  sheetOptionDangerText: {
    color: colors.dangerText,
    fontSize: 14,
    fontWeight: '700'
  },
  setTypePill: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurfaceHover,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  setTypePillText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800'
  },
  copyPendingWrap: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border
  },
  sheetHint: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md
  },
  inputLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6
  },
  input: {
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
  textArea: {
    minHeight: 96,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: 16,
    marginBottom: spacing.md
  },
  presetChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  presetChip: {
    minHeight: TOUCH_TARGET - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  presetChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  presetChipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600'
  },
  presetChipTextActive: {
    color: colors.primaryHover,
    fontWeight: '700'
  },
  switchCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  switchCheckLabel: {
    color: colors.text,
    fontSize: 13,
    flex: 1
  },
  sheetBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  grid2: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  grid2Col: {
    flex: 1
  },
  finishStatsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  finishStatBox: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm
  },
  finishStatLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2
  },
  finishStatVal: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800'
  },
  prBadgeWrap: {
    marginBottom: spacing.md
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
