import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheetModal, Button } from '@/components/ui';
import { store, useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { BodyMetricEntry, WeightUnit } from '@/types/models';
import { roundClean, toDateInputValue } from '@/utils/format';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';
import { convertWeight } from '@/utils/workout-math';

export interface BodyMetricModalProps {
  visible: boolean;
  metricId?: string | null;
  onClose: () => void;
  onSaved?: () => void;
}

function parseOptionalMetric(raw: string): number | null {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? roundClean(n) : null;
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

export function BodyMetricModal({
  visible,
  metricId = null,
  onClose,
  onSaved
}: BodyMetricModalProps): React.JSX.Element {
  const { state } = useAppStore();

  const existing = useMemo(() => {
    if (!metricId) return null;
    return (state.bodyMetrics || []).find((m) => m.id === metricId) || null;
  }, [metricId, state.bodyMetrics]);

  const unit: WeightUnit = existing?.unit || state.settings.unit || 'kg';

  const [dateStr, setDateStr] = useState('');
  const [weightText, setWeightText] = useState('');
  const [bodyFatText, setBodyFatText] = useState('');
  const [waistText, setWaistText] = useState('');
  const [chestText, setChestText] = useState('');
  const [armText, setArmText] = useState('');
  const [thighText, setThighText] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!visible) return;
    const list = Array.isArray(store.state.bodyMetrics) ? store.state.bodyMetrics : [];
    const latest = list[0] || null;

    setDateStr(existing?.date || toDateInputValue(new Date().toISOString()));
    setWeightText(
      existing
        ? String(existing.weight)
        : (latest ? String(convertWeight(latest.weight, latest.unit || 'kg', unit)) : '')
    );
    setBodyFatText(existing?.bodyFat !== null && existing?.bodyFat !== undefined ? String(existing.bodyFat) : '');
    setWaistText(existing?.waist !== null && existing?.waist !== undefined ? String(existing.waist) : '');
    setChestText(existing?.chest !== null && existing?.chest !== undefined ? String(existing.chest) : '');
    setArmText(existing?.arm !== null && existing?.arm !== undefined ? String(existing.arm) : '');
    setThighText(existing?.thigh !== null && existing?.thigh !== undefined ? String(existing.thigh) : '');
    setNotes(existing?.notes || '');
  }, [visible, existing, unit]);

  const handleSave = () => {
    const weight = parseOptionalMetric(weightText);
    if (!weight || weight < 20 || weight > 400) {
      showToast('Informe um peso corporal válido.', true);
      return;
    }

    const cleanDate = dateStr.trim() || toDateInputValue(new Date().toISOString());
    if (!isValidDateString(cleanDate)) {
      showToast('Informe a data no formato AAAA-MM-DD.', true);
      return;
    }

    const entry: BodyMetricEntry = {
      id: existing ? existing.id : uid('bm'),
      date: cleanDate,
      weight,
      unit,
      bodyFat: parseOptionalMetric(bodyFatText),
      waist: parseOptionalMetric(waistText),
      chest: parseOptionalMetric(chestText),
      arm: parseOptionalMetric(armText),
      thigh: parseOptionalMetric(thighText),
      notes: notes.trim()
    };

    if (!Array.isArray(store.state.bodyMetrics)) {
      store.state.bodyMetrics = [];
    }

    if (existing) {
      const idx = store.state.bodyMetrics.findIndex((m) => m.id === existing.id);
      if (idx >= 0) store.state.bodyMetrics[idx] = entry;
    } else {
      store.state.bodyMetrics.push(entry);
    }

    store.state.bodyMetrics.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    store.persist({ render: true });
    showToast(existing ? 'Registro corporal atualizado!' : 'Peso corporal salvo!');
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
        title="Salvar registro"
        variant="primary"
        onPress={handleSave}
        style={styles.footerBtn}
      />
    </View>
  );

  return (
    <BottomSheetModal
      visible={visible}
      title={existing ? 'Editar medida corporal' : 'Registrar peso e medidas'}
      onClose={onClose}
      footer={footer}
      maxHeightRatio={0.92}
    >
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
          <Text style={styles.label}>Peso corporal ({unit})</Text>
          <TextInput
            value={weightText}
            onChangeText={setWeightText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 78,5"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>
      </View>

      <Text style={styles.sectionLabel}>MEDIDAS OPCIONAIS</Text>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Gordura corporal (%)</Text>
          <TextInput
            value={bodyFatText}
            onChangeText={setBodyFatText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 14,5"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>

        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Cintura (cm)</Text>
          <TextInput
            value={waistText}
            onChangeText={setWaistText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 82"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>
      </View>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Peitoral (cm)</Text>
          <TextInput
            value={chestText}
            onChangeText={setChestText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 104"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>

        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Braço (cm)</Text>
          <TextInput
            value={armText}
            onChangeText={setArmText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 38"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>
      </View>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Coxa (cm)</Text>
          <TextInput
            value={thighText}
            onChangeText={setThighText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 59"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.tabular]}
          />
        </View>
        <View style={styles.halfCol} />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Observações (opcional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: em jejum, pós-descanso..."
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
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
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: spacing.xs,
    marginBottom: spacing.sm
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
  tabular: {
    fontVariant: ['tabular-nums']
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  }
});
