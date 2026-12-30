import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheetModal, Button } from '@/components/ui';
import { store } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { Plan, Workout } from '@/types/models';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';

export interface PlanFormModalProps {
  visible: boolean;
  isRename?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function PlanFormModal({
  visible,
  isRename = false,
  onClose,
  onSaved
}: PlanFormModalProps): React.JSX.Element {
  const [name, setName] = useState('');

  useEffect(() => {
    if (!visible) return;
    const activePlan = store.getActivePlan();
    setName(isRename ? activePlan.name : `${activePlan.name} (cópia)`);
  }, [visible, isRename]);

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      showToast('Informe o nome da ficha.', true);
      return;
    }

    const activePlan = store.getActivePlan();

    if (isRename) {
      activePlan.name = cleanName;
      activePlan.updatedAt = new Date().toISOString();
      store.persist({ render: true });
      showToast('Ficha renomeada!');
    } else {
      const clonedWorkouts = (JSON.parse(JSON.stringify(activePlan.workouts)) as Workout[]).map((w) => ({
        ...w,
        id: uid('w'),
        exercises: (w.exercises || []).map((ex) => ({ ...ex, id: uid('ex') }))
      }));
      const newPlan: Plan = {
        id: uid('plan'),
        name: cleanName,
        updatedAt: new Date().toISOString(),
        restDays: activePlan.restDays ? { ...activePlan.restDays } : undefined,
        workouts: clonedWorkouts
      };
      store.state.plans.push(newPlan);
      store.state.activePlanId = newPlan.id;
      store.persist({ render: true });
      showToast(`Ficha "${cleanName}" salva!`);
    }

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
        title={isRename ? 'Salvar nome' : 'Salvar ficha'}
        variant="primary"
        onPress={handleSave}
        style={styles.footerBtn}
      />
    </View>
  );

  return (
    <BottomSheetModal
      visible={visible}
      title={isRename ? 'Renomear ficha' : 'Salvar como nova ficha'}
      onClose={onClose}
      footer={footer}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Nome da ficha</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Push Pull Legs, Hipertrofia Q2..."
          placeholderTextColor={colors.textSubtle}
          selectTextOnFocus
          style={styles.input}
        />
      </View>

      {!isRename ? (
        <Text style={styles.hint}>
          Salva uma cópia completa dos treinos e exercícios atuais para você alternar quando quiser.
        </Text>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.md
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
  hint: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.sm
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  }
});
