import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';

import { BottomSheetModal, Button } from '@/components/ui';
import { DAY_NAMES_SHORT, WEEK_ORDER } from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { Workout } from '@/types/models';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';

export interface WorkoutFormModalProps {
  visible: boolean;
  workoutId?: string | null;
  onClose: () => void;
  onSaved?: (workoutId: string, isNew: boolean) => void;
}

export function WorkoutFormModal({
  visible,
  workoutId = null,
  onClose,
  onSaved
}: WorkoutFormModalProps): React.JSX.Element {
  const { state } = useAppStore();

  const existing = useMemo(
    () => (workoutId ? store.getWorkouts().find((w) => w.id === workoutId) || null : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workoutId, state.activePlanId, state.plans]
  );

  const [name, setName] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(existing?.name || '');
    setSelectedDays(existing ? [...existing.days] : []);
    setNotes(existing?.notes || '');
  }, [visible, existing]);

  const toggleDay = (day: number) => {
    setSelectedDays((prev) => (
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    ));
  };

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      showToast('Informe o nome do treino.', true);
      return;
    }

    const plan = store.getActivePlan();
    const cleanNotes = notes.trim();

    if (existing) {
      existing.name = cleanName;
      existing.days = [...selectedDays];
      existing.notes = cleanNotes;
      plan.updatedAt = new Date().toISOString();
      store.persist({ render: true });
      showToast('Treino atualizado!');
      onSaved?.(existing.id, false);
      onClose();
    } else {
      const newWorkout: Workout = {
        id: uid('w'),
        name: cleanName,
        days: [...selectedDays],
        notes: cleanNotes,
        exercises: []
      };
      plan.workouts.push(newWorkout);
      plan.updatedAt = new Date().toISOString();
      store.ui.editingWorkoutId = newWorkout.id;
      store.persist({ render: true });
      showToast('Treino criado! Agora adicione exercícios.');
      onSaved?.(newWorkout.id, true);
      onClose();
    }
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
        title="Salvar treino"
        variant="primary"
        onPress={handleSave}
        style={styles.footerBtn}
      />
    </View>
  );

  return (
    <BottomSheetModal
      visible={visible}
      title={existing ? 'Editar treino' : 'Novo treino'}
      onClose={onClose}
      footer={footer}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Nome do treino</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Push (Peito, Ombros e Tríceps)"
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Dias da semana</Text>
        <View style={styles.daysRow}>
          {WEEK_ORDER.map((day) => {
            const active = selectedDays.includes(day);
            return (
              <Pressable
                key={day}
                onPress={() => toggleDay(day)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.dayPill,
                  active && styles.dayPillActive,
                  pressed && styles.pressed
                ]}
              >
                <Text style={[styles.dayPillText, active && styles.dayPillTextActive]}>
                  {DAY_NAMES_SHORT[day]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Observações (opcional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: Foco em progressão de carga"
          placeholderTextColor={colors.textSubtle}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.lg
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
    minHeight: 84
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  dayPill: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dayPillActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary
  },
  dayPillText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700'
  },
  dayPillTextActive: {
    color: colors.text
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
