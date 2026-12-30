import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SET_TYPE_META } from '@/core/constants';
import { isStopwatchRunning } from '@/services/workout-session';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type {
  EffortScale,
  ExerciseLibraryItem,
  SessionExercise,
  SessionSet,
  SetType,
  WeightUnit,
  WorkoutSession
} from '@/types/models';
import { formatExerciseMetaLine, resolveExerciseMetadata } from '@/utils/catalog-query';
import { formatExerciseDuration, formatNumber, roundClean } from '@/utils/format';
import {
  computeProgressionTarget,
  convertWeight,
  formatEffortLabel,
  formatLastTimeSummaryText,
  getLastExerciseHistory,
  isWarmupSet,
  normalizeSetType
} from '@/utils/workout-math';

export interface ExerciseCardProps {
  exercise: SessionExercise;
  exIdx: number;
  expanded: boolean;
  unit: WeightUnit;
  weightStep: number;
  effortScale: EffortScale;
  sessions: readonly WorkoutSession[];
  currentSessionId: string;
  exerciseLibrary: readonly ExerciseLibraryItem[];
  onToggleExpand: () => void;
  onUpdateSetField: (setIdx: number, field: 'weight' | 'reps' | 'duration', value: string) => void;
  onStepSetField: (setIdx: number, field: 'weight' | 'reps' | 'duration', delta: number) => void;
  onToggleSetCompleted: (setIdx: number) => void;
  onToggleStopwatch: (setIdx: number) => void;
  onAddSet: () => void;
  onRemoveSet: (setIdx: number) => void;
  onPickSetType: (setIdx: number) => void;
  onPickSetRir: (setIdx: number) => void;
  onGenerateWarmup: () => void;
  onOpenPlateCalc: () => void;
  onEditRest: () => void;
  onManualRest: () => void;
  onOpenGuide: () => void;
  onOpenMenu: () => void;
  onEditPinnedNote: () => void;
  onApplyProgression: (weight: number, reps: number) => void;
  onUpdateNote: (text: string) => void;
}

function formatNumericValue(num: number): string {
  const clean = roundClean(num);
  return String(clean);
}

function parseNumericInput(raw: string): number {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return 0;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

interface NumericSetInputProps {
  value: number;
  allowDecimal: boolean;
  accessibilityLabel: string;
  onChangeValue: (normalized: string) => void;
}

function NumericSetInput({
  value,
  allowDecimal,
  accessibilityLabel,
  onChangeValue
}: NumericSetInputProps): React.JSX.Element {
  const [text, setText] = useState<string>(() => formatNumericValue(value));
  const focusedRef = useRef(false);
  const lastEmittedRef = useRef<number>(roundClean(value));

  useEffect(() => {
    const cleanProp = roundClean(value);
    if (!focusedRef.current || Math.abs(cleanProp - lastEmittedRef.current) > 1e-6) {
      setText(formatNumericValue(cleanProp));
      lastEmittedRef.current = cleanProp;
    }
  }, [value]);

  const handleChangeText = (raw: string) => {
    const sanitized = allowDecimal
      ? raw.replace(/[^0-9.,]/g, '')
      : raw.replace(/[^0-9]/g, '');
    setText(sanitized);

    const normalized = sanitized.replace(',', '.');
    const parsed = parseNumericInput(normalized);
    lastEmittedRef.current = roundClean(parsed);
    onChangeValue(normalized);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    const cleanProp = roundClean(value);
    setText(formatNumericValue(cleanProp));
    lastEmittedRef.current = cleanProp;
  };

  return (
    <TextInput
      style={styles.stepperInput}
      value={text}
      onChangeText={handleChangeText}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={handleBlur}
      keyboardType={allowDecimal ? 'decimal-pad' : 'number-pad'}
      returnKeyType="done"
      selectTextOnFocus
      accessibilityLabel={accessibilityLabel}
      placeholderTextColor={colors.textSubtle}
    />
  );
}

function getSetTypePillColors(type: SetType) {
  switch (type) {
    case 'warmup':
      return { bg: colors.warmupSoft, border: colors.warmupBorder, text: colors.warmup };
    case 'dropset':
      return { bg: colors.dropsetSoft, border: colors.dropsetBorder, text: colors.dropset };
    case 'failure':
      return { bg: colors.dangerSoft, border: colors.dangerBorder, text: colors.dangerText };
    default:
      return { bg: colors.bgSurface, border: colors.borderStrong, text: colors.text };
  }
}

function formatPrevSetHint(
  ex: SessionExercise,
  prevSet: SessionSet | null,
  prevUnit: WeightUnit,
  displayUnit: WeightUnit
): string {
  if (!prevSet) return '';
  if (ex.type === 'timed') {
    return `Ant: ${formatExerciseDuration(prevSet.duration, ex.durationUnit)}`;
  }
  const w = convertWeight(prevSet.weight, prevUnit || displayUnit, displayUnit);
  if (w > 0) return `Ant: ${formatNumber(w)}×${prevSet.reps}`;
  return `Ant: ${prevSet.reps} reps`;
}

function renderPRBadges(setObj: SessionSet): React.JSX.Element[] {
  if (isWarmupSet(setObj)) return [];
  const list: React.JSX.Element[] = [];
  if (setObj.prWeight) list.push(<Badge key="w" label="PR Carga" variant="gold" style={styles.prBadge} textStyle={styles.prBadgeText} />);
  if (setObj.prReps) list.push(<Badge key="r" label="PR Reps" variant="gold" style={styles.prBadge} textStyle={styles.prBadgeText} />);
  if (setObj.pr1RM && !setObj.prWeight) {
    list.push(<Badge key="1rm" label="PR 1RM" variant="gold" style={styles.prBadge} textStyle={styles.prBadgeText} />);
  }
  if (setObj.prDuration) list.push(<Badge key="d" label="PR Tempo" variant="gold" style={styles.prBadge} textStyle={styles.prBadgeText} />);
  return list;
}

export function ExerciseCard({
  exercise,
  exIdx,
  expanded,
  unit,
  weightStep,
  effortScale,
  sessions,
  currentSessionId,
  exerciseLibrary,
  onToggleExpand,
  onUpdateSetField,
  onStepSetField,
  onToggleSetCompleted,
  onToggleStopwatch,
  onAddSet,
  onRemoveSet,
  onPickSetType,
  onPickSetRir,
  onGenerateWarmup,
  onOpenPlateCalc,
  onEditRest,
  onManualRest,
  onOpenGuide,
  onOpenMenu,
  onEditPinnedNote,
  onApplyProgression,
  onUpdateNote
}: ExerciseCardProps): React.JSX.Element {
  const [noteText, setNoteText] = useState(exercise.notes || '');
  const noteFocusedRef = useRef(false);

  useEffect(() => {
    if (!noteFocusedRef.current) {
      setNoteText(exercise.notes || '');
    }
  }, [exercise.notes]);

  const workingSets = useMemo(
    () => exercise.sets.filter((s) => !isWarmupSet(s)),
    [exercise.sets]
  );
  const doneCount = workingSets.filter((s) => s.completed).length;
  const totalWorking = workingSets.length;
  const warmupCount = exercise.sets.length - totalWorking;
  const allDone = totalWorking > 0 && doneCount === totalWorking;
  const hasPR = workingSets.some(
    (s) => s.completed && (s.prWeight || s.prReps || s.prDuration || s.pr1RM)
  );

  const history = useMemo(
    () => getLastExerciseHistory(sessions, exercise.name, currentSessionId),
    [sessions, exercise.name, currentSessionId]
  );

  const metaLine = useMemo(
    () => formatExerciseMetaLine(resolveExerciseMetadata(exercise, exerciseLibrary)),
    [exercise, exerciseLibrary]
  );

  const pinnedNote = useMemo(() => {
    const key = (exercise.name || '').trim().toLowerCase();
    const entry = exerciseLibrary.find((item) => (item.name || '').trim().toLowerCase() === key);
    return entry?.pinnedNote || '';
  }, [exerciseLibrary, exercise.name]);

  const progression = useMemo(
    () => (expanded && !allDone
      ? computeProgressionTarget(exercise, history, { weightStep, unit })
      : null),
    [expanded, allDone, exercise, history, weightStep, unit]
  );

  const lastTime = useMemo(
    () => formatLastTimeSummaryText(history, unit),
    [history, unit]
  );

  const restLabel = exercise.rest > 0 ? `${exercise.rest}s` : 'Off';

  let workingSeq = 0;

  return (
    <View style={[styles.card, allDone && styles.cardAllDone]}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onToggleExpand}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.header}
      >
        <View style={styles.headerMain}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {exercise.name}
            </Text>
            {hasPR ? (
              <Badge label="PR" variant="gold" style={styles.miniBadge} textStyle={styles.miniBadgeText} />
            ) : null}
            {warmupCount > 0 ? (
              <Badge label={`${warmupCount}W`} variant="warmup" style={styles.miniBadge} textStyle={styles.miniBadgeText} />
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {metaLine ? `${metaLine} · ` : ''}
            Meta: {totalWorking}×{exercise.repsTarget || (exercise.type === 'timed' ? exercise.durationUnit : 'reps')} · {restLabel}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Badge
            label={`${doneCount}/${totalWorking}`}
            variant={allDone ? 'primary' : 'default'}
          />
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d={expanded ? 'M6 15L12 9L18 15' : 'M6 9L12 15L18 9'}
              stroke={colors.textMuted}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      </TouchableOpacity>

      {expanded ? (
        <View style={styles.body}>
          {pinnedNote ? (
            <View style={styles.pinnedBanner}>
              <View style={styles.pinnedContent}>
                <Text style={styles.pinnedTag}>NOTA FIXA</Text>
                <Text style={styles.pinnedText}>{pinnedNote}</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onEditPinnedNote}
                accessibilityRole="button"
                accessibilityLabel="Editar nota fixa"
                style={styles.iconBtn}
              >
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 20h9M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
                    stroke={colors.textMuted}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onEditPinnedNote}
              accessibilityRole="button"
              style={styles.pinnedAddBtn}
            >
              <Text style={styles.pinnedAddText}>
                + Fixar nota permanente (banco, pino, pegada...)
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.lastTimeBox}>
            <Text style={styles.lastTimeText}>
              {lastTime.label ? (
                <Text style={styles.lastTimeLabel}>{lastTime.label} </Text>
              ) : null}
              {lastTime.values}
            </Text>
          </View>

          {progression ? (
            <View
              style={[
                styles.progressionBanner,
                progression.action === 'increase_weight' && styles.progressionUp
              ]}
            >
              <View style={styles.progressionInfo}>
                <Text style={styles.progressionTitle}>
                  {progression.action === 'increase_weight'
                    ? 'Sobrecarga progressiva'
                    : 'Próxima meta'}
                </Text>
                <Text style={styles.progressionMsg}>{progression.message}</Text>
              </View>
              <Button
                title="Aplicar"
                variant="secondary"
                size="sm"
                onPress={() => onApplyProgression(progression.suggestedWeight, progression.suggestedReps)}
              />
            </View>
          ) : null}

          <View style={styles.setsList}>
            {exercise.sets.map((st, setIdx) => {
              let prevSet: SessionSet | null = null;
              if (!isWarmupSet(st)) {
                const wIdx = workingSeq;
                workingSeq += 1;
                prevSet = history?.completedSets?.[wIdx] || null;
              }
              const workingNumber = workingSeq;
              const type = normalizeSetType(st.setType);
              const meta = SET_TYPE_META[type];
              const typeColors = getSetTypePillColors(type);
              const typeLabel = type === 'normal' ? `Série ${workingNumber}` : `${meta.code} · ${meta.label}`;
              const prevHint = !isWarmupSet(st)
                ? formatPrevSetHint(exercise, prevSet, history?.unit || unit, unit)
                : '';
              const prBadges = renderPRBadges(st);
              const hasRir = st.rir !== null && st.rir !== undefined;
              const effortLabel = hasRir
                ? formatEffortLabel(st.rir, effortScale)
                : (effortScale === 'rpe' ? 'RPE' : 'RIR');
              const showEffort = exercise.type !== 'timed' && effortScale !== 'off' && !isWarmupSet(st);
              const durStep = exercise.durationUnit === 'min' ? 1 : 5;
              const swRunning = isStopwatchRunning(exIdx, setIdx);

              return (
                <View
                  key={st.id || `set-${setIdx}`}
                  style={[
                    styles.setRow,
                    type === 'warmup' && styles.setRowWarmup,
                    type === 'dropset' && styles.setRowDropset,
                    type === 'failure' && styles.setRowFailure,
                    st.completed && styles.setRowCompleted
                  ]}
                >
                  <View style={styles.setRowTop}>
                    <View style={styles.setLabelsWrap}>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => onPickSetType(setIdx)}
                        accessibilityRole="button"
                        accessibilityLabel={`Tipo da série: ${meta.label}. Toque para alterar`}
                        style={[
                          styles.pillBtn,
                          {
                            backgroundColor: typeColors.bg,
                            borderColor: typeColors.border
                          }
                        ]}
                      >
                        <Text style={[styles.pillText, { color: typeColors.text }]}>
                          {typeLabel}
                        </Text>
                      </TouchableOpacity>

                      {showEffort ? (
                        <TouchableOpacity
                          activeOpacity={0.75}
                          onPress={() => onPickSetRir(setIdx)}
                          accessibilityRole="button"
                          accessibilityLabel={`Definir ${effortScale === 'rpe' ? 'RPE' : 'RIR'} da série ${setIdx + 1}`}
                          style={[styles.pillBtn, hasRir && styles.effortFilled]}
                        >
                          <Text style={[styles.pillText, hasRir && styles.effortFilledText]}>
                            {effortLabel}
                          </Text>
                        </TouchableOpacity>
                      ) : null}

                      {prevHint ? (
                        <Text style={styles.prevHint}>{prevHint}</Text>
                      ) : null}

                      {prBadges}
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => onRemoveSet(setIdx)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remover série ${setIdx + 1}`}
                      style={styles.removeSetBtn}
                    >
                      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M6 6L18 18M18 6L6 18"
                          stroke={colors.textSubtle}
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                  </View>

                  {exercise.type === 'timed' ? (
                    <View style={styles.timedGrid}>
                      <View style={styles.stepperGroup}>
                        <Text style={styles.fieldLabel}>Duração ({exercise.durationUnit})</Text>
                        <View style={styles.stepper}>
                          <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => onStepSetField(setIdx, 'duration', -durStep)}
                            accessibilityRole="button"
                            accessibilityLabel="Diminuir duração"
                            style={styles.stepperBtn}
                          >
                            <Text style={styles.stepperBtnText}>−</Text>
                          </TouchableOpacity>
                          <NumericSetInput
                            value={st.duration}
                            allowDecimal
                            accessibilityLabel={`Duração série ${setIdx + 1}`}
                            onChangeValue={(v) => onUpdateSetField(setIdx, 'duration', v)}
                          />
                          <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => onStepSetField(setIdx, 'duration', durStep)}
                            accessibilityRole="button"
                            accessibilityLabel="Aumentar duração"
                            style={styles.stepperBtn}
                          >
                            <Text style={styles.stepperBtnText}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      <Button
                        title={swRunning ? 'Parar' : 'Cron.'}
                        variant={swRunning ? 'primary' : 'secondary'}
                        size="sm"
                        onPress={() => onToggleStopwatch(setIdx)}
                        accessibilityLabel="Cronômetro para esta série"
                        style={styles.swBtn}
                      />

                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => onToggleSetCompleted(setIdx)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: st.completed }}
                        accessibilityLabel={`Marcar série ${setIdx + 1} como concluída`}
                        style={[styles.checkBtn, st.completed && styles.checkBtnChecked]}
                      >
                        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M5 13L9.5 17.5L19 7"
                            stroke={st.completed ? colors.onPrimary : colors.textMuted}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.strengthGrid}>
                      <View style={styles.steppersRow}>
                        <View style={styles.stepperGroup}>
                          <Text style={styles.fieldLabel}>Carga ({unit})</Text>
                          <View style={styles.stepper}>
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => onStepSetField(setIdx, 'weight', -weightStep)}
                              accessibilityRole="button"
                              accessibilityLabel="Diminuir carga"
                              style={styles.stepperBtn}
                            >
                              <Text style={styles.stepperBtnText}>−</Text>
                            </TouchableOpacity>
                            <NumericSetInput
                              value={st.weight}
                              allowDecimal
                              accessibilityLabel={`Carga série ${setIdx + 1}`}
                              onChangeValue={(v) => onUpdateSetField(setIdx, 'weight', v)}
                            />
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => onStepSetField(setIdx, 'weight', weightStep)}
                              accessibilityRole="button"
                              accessibilityLabel="Aumentar carga"
                              style={styles.stepperBtn}
                            >
                              <Text style={styles.stepperBtnText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        <View style={styles.stepperGroup}>
                          <Text style={styles.fieldLabel}>Repetições</Text>
                          <View style={styles.stepper}>
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => onStepSetField(setIdx, 'reps', -1)}
                              accessibilityRole="button"
                              accessibilityLabel="Diminuir repetições"
                              style={styles.stepperBtn}
                            >
                              <Text style={styles.stepperBtnText}>−</Text>
                            </TouchableOpacity>
                            <NumericSetInput
                              value={st.reps}
                              allowDecimal={false}
                              accessibilityLabel={`Repetições série ${setIdx + 1}`}
                              onChangeValue={(v) => onUpdateSetField(setIdx, 'reps', v)}
                            />
                            <TouchableOpacity
                              activeOpacity={0.75}
                              onPress={() => onStepSetField(setIdx, 'reps', 1)}
                              accessibilityRole="button"
                              accessibilityLabel="Aumentar repetições"
                              style={styles.stepperBtn}
                            >
                              <Text style={styles.stepperBtnText}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => onToggleSetCompleted(setIdx)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: st.completed }}
                        accessibilityLabel={`Marcar série ${setIdx + 1} como concluída`}
                        style={[styles.checkBtn, styles.checkBtnFull, st.completed && styles.checkBtnChecked]}
                      >
                        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M5 13L9.5 17.5L19 7"
                            stroke={st.completed ? colors.onPrimary : colors.textMuted}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                        <Text style={[styles.checkBtnLabel, st.completed && styles.checkBtnLabelChecked]}>
                          {st.completed ? 'Concluída' : 'Marcar série'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <View style={styles.actionsBar}>
            <Button title="+ Série" variant="secondary" size="sm" onPress={onAddSet} />
            {exercise.type !== 'timed' ? (
              <Button title="Aquecer" variant="secondary" size="sm" onPress={onGenerateWarmup} />
            ) : null}
            {exercise.type !== 'timed' ? (
              <Button title="Anilhas" variant="secondary" size="sm" onPress={onOpenPlateCalc} />
            ) : null}
            <Button title={`Desc. ${restLabel}`} variant="secondary" size="sm" onPress={onManualRest} />
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onEditRest}
              accessibilityRole="button"
              accessibilityLabel={`Ajustar descanso de ${exercise.name}`}
              style={styles.iconBtn}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 20h9M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
                  stroke={colors.textMuted}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
            <Button title="Guia" variant="secondary" size="sm" onPress={onOpenGuide} />
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onOpenMenu}
              accessibilityRole="button"
              accessibilityLabel={`Mais opções para ${exercise.name}`}
              style={styles.iconBtn}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill={colors.textMuted}>
                <Circle cx={12} cy={5} r={1.8} />
                <Circle cx={12} cy={12} r={1.8} />
                <Circle cx={12} cy={19} r={1.8} />
              </Svg>
            </TouchableOpacity>
          </View>

          <View style={styles.noteField}>
            <Text style={styles.fieldLabel}>Observações desta sessão</Text>
            <TextInput
              style={styles.noteInput}
              value={noteText}
              multiline
              onFocus={() => {
                noteFocusedRef.current = true;
              }}
              onBlur={() => {
                noteFocusedRef.current = false;
              }}
              onChangeText={(txt) => {
                setNoteText(txt);
                onUpdateNote(txt);
              }}
              placeholder="Ex.: carga subiu fácil, dor leve no ombro, cadência controlada..."
              placeholderTextColor={colors.textSubtle}
              textAlignVertical="top"
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    overflow: 'hidden'
  },
  cardAllDone: {
    borderColor: colors.primaryBorder
  },
  header: {
    minHeight: 68,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  headerMain: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  miniBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1
  },
  miniBadgeText: {
    fontSize: 10
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    gap: spacing.md
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs
  },
  pinnedContent: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 4
  },
  pinnedTag: {
    color: colors.textSubtle,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 2
  },
  pinnedText: {
    color: colors.text,
    fontSize: 13
  },
  pinnedAddBtn: {
    minHeight: TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgInput,
    justifyContent: 'center',
    paddingHorizontal: spacing.md
  },
  pinnedAddText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '500'
  },
  lastTimeBox: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  lastTimeText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: ['tabular-nums']
  },
  lastTimeLabel: {
    color: colors.text,
    fontWeight: '700'
  },
  progressionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    padding: spacing.md
  },
  progressionUp: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft
  },
  progressionInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  progressionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  progressionMsg: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums']
  },
  setsList: {
    gap: spacing.sm
  },
  setRow: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
    gap: spacing.sm
  },
  setRowWarmup: {
    borderColor: colors.warmupBorder
  },
  setRowDropset: {
    borderColor: colors.dropsetBorder
  },
  setRowFailure: {
    borderColor: colors.dangerBorder
  },
  setRowCompleted: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.primaryBorder
  },
  setRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs
  },
  setLabelsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6
  },
  pillBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSurface,
    justifyContent: 'center',
    alignItems: 'center'
  },
  pillText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700'
  },
  effortFilled: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft
  },
  effortFilledText: {
    color: colors.text
  },
  prevHint: {
    color: colors.textSubtle,
    fontSize: 11,
    fontVariant: ['tabular-nums']
  },
  prBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2
  },
  prBadgeText: {
    fontSize: 10
  },
  removeSetBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  strengthGrid: {
    gap: spacing.sm
  },
  steppersRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  timedGrid: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm
  },
  stepperGroup: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    overflow: 'hidden'
  },
  stepperBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSurface
  },
  stepperBtnText: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 22
  },
  stepperInput: {
    flex: 1,
    minWidth: 40,
    height: TOUCH_TARGET,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 4
  },
  swBtn: {
    minWidth: 68
  },
  checkBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6
  },
  checkBtnFull: {
    width: '100%'
  },
  checkBtnChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  checkBtnLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700'
  },
  checkBtnLabelChecked: {
    color: colors.onPrimary
  },
  actionsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs + 2
  },
  iconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  noteField: {
    gap: 6
  },
  noteInput: {
    minHeight: 68,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.text,
    fontSize: 14,
    lineHeight: 20
  }
});
