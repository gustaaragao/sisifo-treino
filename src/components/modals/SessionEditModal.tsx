import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BottomSheetModal, Button, Card } from '@/components/ui';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { WeightUnit } from '@/types/models';
import { toDateInputValue } from '@/utils/format';
import { showToast } from '@/utils/toast';
import { recalculateSessionPRs } from '@/utils/workout-math';

export interface SessionEditModalProps {
  visible: boolean;
  sessionId: string | null;
  onClose: () => void;
  onSaved?: () => void;
}

interface EditableSetDraft {
  id: string;
  weightText: string;
  repsText: string;
  durationText: string;
  completed: boolean;
}

interface EditableExerciseDraft {
  name: string;
  type: 'strength' | 'timed';
  sets: EditableSetDraft[];
}

function CheckIcon({ color = colors.onPrimary }: { color?: string }): React.JSX.Element {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13l4 4L19 7"
        stroke={color}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function parseNonNegative(raw: string): number {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return 0;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function isValidDateString(str: string): boolean {
  const match = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function SessionEditModal({
  visible,
  sessionId,
  onClose,
  onSaved
}: SessionEditModalProps): React.JSX.Element {
  const { state } = useAppStore();

  const session = useMemo(
    () => (sessionId ? state.sessions.find((s) => s.id === sessionId) || null : null),
    [sessionId, state.sessions]
  );

  const [workoutName, setWorkoutName] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [durationMinText, setDurationMinText] = useState('1');
  const [notes, setNotes] = useState('');
  const [exercisesDraft, setExercisesDraft] = useState<EditableExerciseDraft[]>([]);

  useEffect(() => {
    if (!visible || !session) return;
    setWorkoutName(session.workoutName || '');
    setDateStr(toDateInputValue(session.finishedAt || session.startedAt));
    setDurationMinText(String(Math.max(1, Math.round((session.durationSeconds || 60) / 60))));
    setNotes(session.notes || '');
    setExercisesDraft(
      (session.exercises || []).map((ex) => ({
        name: ex.name,
        type: ex.type === 'timed' ? 'timed' : 'strength',
        sets: (ex.sets || []).map((st) => ({
          id: st.id,
          weightText: String(st.weight ?? 0),
          repsText: String(st.reps ?? 0),
          durationText: String(st.duration ?? 0),
          completed: Boolean(st.completed)
        }))
      }))
    );
  }, [visible, session]);

  const sessUnit: WeightUnit = session?.unit || state.settings.unit || 'kg';

  const updateSetField = (
    exIdx: number,
    setIdx: number,
    patch: Partial<EditableSetDraft>
  ) => {
    setExercisesDraft((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((st, j) => (j === setIdx ? { ...st, ...patch } : st))
        };
      })
    );
  };

  const handleSave = () => {
    if (!session) return;
    const cleanDate = dateStr.trim();
    if (!isValidDateString(cleanDate)) {
      showToast('Informe a data no formato AAAA-MM-DD.', true);
      return;
    }

    const target = store.state.sessions.find((s) => s.id === session.id);
    if (!target) return;

    target.workoutName = workoutName.trim() || target.workoutName;

    const currentDateStr = toDateInputValue(target.finishedAt || target.startedAt);
    if (cleanDate !== currentDateStr) {
      const oldDate = new Date(target.finishedAt || target.startedAt);
      const validOld = !Number.isNaN(oldDate.getTime());
      const hours = validOld ? oldDate.getHours() : 12;
      const minsOld = validOld ? oldDate.getMinutes() : 0;
      const secsOld = validOld ? oldDate.getSeconds() : 0;
      const msOld = validOld ? oldDate.getMilliseconds() : 0;
      const [y, m, d] = cleanDate.split('-').map(Number);
      if (y && m && d) {
        target.finishedAt = new Date(y, m - 1, d, hours, minsOld, secsOld, msOld).toISOString();
      }
    }

    const mins = Math.max(1, Math.round(parseNonNegative(durationMinText) || 1));
    target.durationSeconds = mins * 60;
    target.notes = notes.trim();

    exercisesDraft.forEach((exDraft, exIdx) => {
      const targetEx = target.exercises[exIdx];
      if (!targetEx) return;
      exDraft.sets.forEach((stDraft, setIdx) => {
        const targetSet = targetEx.sets[setIdx];
        if (!targetSet) return;
        targetSet.completed = stDraft.completed;
        if (exDraft.type === 'timed') {
          targetSet.duration = parseNonNegative(stDraft.durationText);
        } else {
          targetSet.weight = parseNonNegative(stDraft.weightText);
          targetSet.reps = Math.round(parseNonNegative(stDraft.repsText));
        }
      });
    });

    recalculateSessionPRs(store.state.sessions, target, {
      formula: store.state.settings.oneRepMaxFormula || 'epley'
    });

    store.state.sessions.sort(
      (a, b) => new Date(b.finishedAt || b.startedAt).getTime() - new Date(a.finishedAt || a.startedAt).getTime()
    );

    store.persist({ render: true });
    showToast('Sessão e recordes atualizados!');
    onSaved?.();
    onClose();
  };

  const footer = (
    <View style={styles.footerRow}>
      <Button
        title="Cancelar"
        variant="secondary"
        onPress={onClose}
        style={styles.footerBtn}
      />
      <Button
        title="Salvar alterações"
        variant="primary"
        onPress={handleSave}
        style={styles.footerBtn}
      />
    </View>
  );

  return (
    <BottomSheetModal
      visible={visible && Boolean(session)}
      title="Editar sessão"
      onClose={onClose}
      footer={footer}
      maxHeightRatio={0.92}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Nome do treino</Text>
        <TextInput
          value={workoutName}
          onChangeText={setWorkoutName}
          style={styles.input}
        />
      </View>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Data (AAAA-MM-DD)</Text>
          <TextInput
            value={dateStr}
            onChangeText={setDateStr}
            placeholder="2026-01-15"
            placeholderTextColor={colors.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={10}
            style={[styles.input, styles.tabular]}
          />
        </View>

        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Duração (minutos)</Text>
          <TextInput
            value={durationMinText}
            onChangeText={setDurationMinText}
            keyboardType="number-pad"
            maxLength={4}
            style={[styles.input, styles.tabular]}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Observações da sessão</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: dormi bem, treino intenso..."
          placeholderTextColor={colors.textSubtle}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
        />
      </View>

      <View style={styles.divider} />
      <Text style={styles.sectionLabel}>SÉRIES REGISTRADAS ({sessUnit.toUpperCase()})</Text>

      <View style={styles.exerciseList}>
        {exercisesDraft.map((ex, exIdx) => (
          <Card key={`${ex.name}_${exIdx}`} variant="surface" style={styles.exCard}>
            <Text style={styles.exTitle}>{ex.name}</Text>

            <View style={styles.setHeaderRow}>
              <Text style={styles.setIdxHeader}>#</Text>
              {ex.type === 'timed' ? (
                <Text style={styles.setColHeader}>Duração</Text>
              ) : (
                <>
                  <Text style={styles.setColHeader}>Carga ({sessUnit})</Text>
                  <Text style={styles.setColHeader}>Reps</Text>
                </>
              )}
              <Text style={styles.setCheckHeader}>OK</Text>
            </View>

            {ex.sets.map((st, setIdx) => (
              <View key={st.id || `${exIdx}_${setIdx}`} style={styles.setRow}>
                <Text style={styles.setIdx}>#{setIdx + 1}</Text>

                {ex.type === 'timed' ? (
                  <TextInput
                    value={st.durationText}
                    onChangeText={(val) => updateSetField(exIdx, setIdx, { durationText: val })}
                    keyboardType="decimal-pad"
                    accessibilityLabel={`Duração da série ${setIdx + 1}`}
                    style={[styles.setInput, styles.tabular]}
                  />
                ) : (
                  <>
                    <TextInput
                      value={st.weightText}
                      onChangeText={(val) => updateSetField(exIdx, setIdx, { weightText: val })}
                      keyboardType="decimal-pad"
                      accessibilityLabel={`Carga da série ${setIdx + 1}`}
                      style={[styles.setInput, styles.tabular]}
                    />
                    <TextInput
                      value={st.repsText}
                      onChangeText={(val) => updateSetField(exIdx, setIdx, { repsText: val })}
                      keyboardType="number-pad"
                      accessibilityLabel={`Repetições da série ${setIdx + 1}`}
                      style={[styles.setInput, styles.tabular]}
                    />
                  </>
                )}

                <Pressable
                  onPress={() => updateSetField(exIdx, setIdx, { completed: !st.completed })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: st.completed }}
                  accessibilityLabel={`Marcar série ${setIdx + 1} como concluída`}
                  style={({ pressed }) => [styles.checkBtn, pressed && styles.pressed]}
                >
                  <View style={[styles.checkboxBox, st.completed && styles.checkboxBoxChecked]}>
                    {st.completed ? <CheckIcon /> : null}
                  </View>
                </Pressable>
              </View>
            ))}
          </Card>
        ))}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.md
  },
  row2: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  halfCol: {
    flex: 1,
    minWidth: 0
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6
  },
  input: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 16
  },
  textarea: {
    minHeight: 68
  },
  tabular: {
    fontVariant: ['tabular-nums']
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: spacing.sm
  },
  exerciseList: {
    gap: 10
  },
  exCard: {
    padding: 10
  },
  exTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.sm
  },
  setHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4
  },
  setIdxHeader: {
    width: 28,
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center'
  },
  setColHeader: {
    flex: 1,
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '700'
  },
  setCheckHeader: {
    width: TOUCH_TARGET,
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center'
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6
  },
  setIdx: {
    width: 28,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums']
  },
  setInput: {
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 16
  },
  checkBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxBoxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  },
  pressed: {
    opacity: 0.72
  }
});
