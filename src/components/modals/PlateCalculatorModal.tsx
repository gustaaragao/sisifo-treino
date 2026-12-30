import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';

import { BottomSheetModal, Button } from '@/components/ui';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { WeightUnit } from '@/types/models';
import { formatNumber, roundClean } from '@/utils/format';
import { calculatePlatesPerSide } from '@/utils/workout-math';

export interface PlateCalculatorModalProps {
  visible: boolean;
  initialWeight: number;
  unit: WeightUnit;
  equipment?: string;
  exerciseName?: string;
  onClose: () => void;
  onApply?: (weight: number, options: { applyAll: boolean }) => void;
}

interface BarPreset {
  label: string;
  weight: number;
}

function getBarPresets(unit: WeightUnit): BarPreset[] {
  if (unit === 'lb') {
    return [
      { label: 'Olímpica (45 lb)', weight: 45 },
      { label: 'Padrão (25 lb)', weight: 25 },
      { label: 'Barra W (15 lb)', weight: 15 },
      { label: 'Sem barra (0)', weight: 0 }
    ];
  }
  return [
    { label: 'Olímpica (20 kg)', weight: 20 },
    { label: 'Padrão (12 kg)', weight: 12 },
    { label: 'Barra W (8 kg)', weight: 8 },
    { label: 'Sem barra (0)', weight: 0 }
  ];
}

function defaultBarForEquipment(equipment: string | undefined, unit: WeightUnit): number {
  if (equipment === 'machine' || equipment === 'cable' || equipment === 'dumbbell') {
    return 0;
  }
  return unit === 'lb' ? 45 : 20;
}

function plateHeightPx(weight: number, unit: WeightUnit): number {
  const maxPlate = unit === 'lb' ? 45 : 25;
  const ratio = Math.min(1, Math.max(0.36, Math.sqrt(weight / maxPlate)));
  return Math.round(ratio * 84);
}

function plateWidthPx(weight: number, unit: WeightUnit): number {
  const heavy = unit === 'lb' ? 35 : 20;
  return weight >= heavy ? 30 : 26;
}

function parseNumeric(raw: string): number {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return 0;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return Math.min(2000, Math.max(0, n));
}

export function PlateCalculatorModal({
  visible,
  initialWeight,
  unit,
  equipment = 'barbell',
  exerciseName = '',
  onClose,
  onApply
}: PlateCalculatorModalProps): React.JSX.Element {
  const presets = useMemo(() => getBarPresets(unit), [unit]);
  const step = unit === 'lb' ? 5 : 2.5;

  const [targetWeight, setTargetWeight] = useState<number>(
    Math.max(0, Number(initialWeight) || (unit === 'lb' ? 135 : 60))
  );
  const [weightText, setWeightText] = useState<string>(
    String(Math.max(0, Number(initialWeight) || (unit === 'lb' ? 135 : 60)))
  );
  const [barWeight, setBarWeight] = useState<number>(() => defaultBarForEquipment(equipment, unit));

  useEffect(() => {
    if (visible) {
      const next = Math.max(0, Number(initialWeight) || (unit === 'lb' ? 135 : 60));
      setTargetWeight(next);
      setWeightText(String(next));
      setBarWeight(defaultBarForEquipment(equipment, unit));
    }
  }, [visible, initialWeight, unit, equipment]);

  const result = useMemo(
    () => calculatePlatesPerSide(targetWeight, { barWeight, unit }),
    [targetWeight, barWeight, unit]
  );

  const breakdownText = useMemo(() => {
    if (result.platesPerSide.length > 0) {
      return result.platesPerSide
        .map((p) => `${p.count}x ${formatNumber(p.weight)} ${unit}`)
        .join(' + ');
    }
    return result.barWeight > 0
      ? 'Nenhuma anilha (somente a barra)'
      : 'Informe uma carga acima de 0';
  }, [result, unit]);

  const handleWeightTextChange = (text: string) => {
    setWeightText(text);
    setTargetWeight(parseNumeric(text));
  };

  const adjustWeight = (delta: number) => {
    const next = Math.min(2000, Math.max(0, roundClean(targetWeight + delta)));
    setTargetWeight(next);
    setWeightText(String(next));
  };

  const handleApply = (applyAll: boolean) => {
    if (!onApply) return;
    const finalWeight = targetWeight > 0 ? result.achievedTotal : 0;
    onApply(finalWeight, { applyAll });
    onClose();
  };

  const footer = onApply ? (
    <View style={styles.footerRow}>
      <Button
        title="Aplicar 1ª pendente"
        variant="secondary"
        size="sm"
        onPress={() => handleApply(false)}
        style={styles.footerBtn}
      />
      <Button
        title="Aplicar em todas pendentes"
        variant="primary"
        size="sm"
        onPress={() => handleApply(true)}
        style={styles.footerBtn}
      />
    </View>
  ) : (
    <Button title="Fechar" variant="primary" block onPress={onClose} />
  );

  return (
    <BottomSheetModal
      visible={visible}
      title="Calculadora de anilhas"
      subtitle={exerciseName || undefined}
      onClose={onClose}
      footer={footer}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Carga total desejada ({unit})</Text>
        <View style={styles.stepper}>
          <Pressable
            onPress={() => adjustWeight(-step)}
            accessibilityRole="button"
            accessibilityLabel="Diminuir carga"
            style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
          >
            <Text style={styles.stepperSymbol}>-</Text>
          </Pressable>

          <TextInput
            value={weightText}
            onChangeText={handleWeightTextChange}
            keyboardType="decimal-pad"
            selectTextOnFocus
            maxLength={7}
            accessibilityLabel={`Carga total desejada em ${unit}`}
            style={styles.stepperInput}
          />

          <Pressable
            onPress={() => adjustWeight(step)}
            accessibilityRole="button"
            accessibilityLabel="Aumentar carga"
            style={({ pressed }) => [styles.stepperBtn, pressed && styles.pressed]}
          >
            <Text style={styles.stepperSymbol}>+</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Peso da barra</Text>
        <View style={styles.presetsGrid}>
          {presets.map((preset) => {
            const active = preset.weight === barWeight;
            return (
              <Pressable
                key={preset.label}
                onPress={() => setBarWeight(preset.weight)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.presetChip,
                  active && styles.presetChipActive,
                  pressed && styles.pressed
                ]}
              >
                <Text style={[styles.presetText, active && styles.presetTextActive]}>
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.calcCard}>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>Por lado</Text>
            <Text style={styles.summaryValue}>
              {formatNumber(result.perSideAchieved)} {unit}
            </Text>
          </View>
          <View style={styles.summaryRight}>
            <Text style={styles.summaryLabel}>Total montado</Text>
            <Text style={styles.summaryValue}>
              {formatNumber(result.achievedTotal)} {unit}
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.diagramScroll}
          accessibilityLabel="Diagrama de anilhas por lado"
        >
          <View style={styles.diagram}>
            <View style={styles.shaft} />
            <View style={styles.collar} />
            <View style={styles.sleeve}>
              <View style={styles.sleeveBar} />
              {result.flatPlates.length > 0 ? (
                result.flatPlates.slice(0, 10).map((w, idx) => (
                  <View
                    key={`${w}_${idx}`}
                    style={[
                      styles.plate,
                      {
                        height: plateHeightPx(w, unit),
                        width: plateWidthPx(w, unit)
                      }
                    ]}
                  >
                    <Text style={styles.plateText} numberOfLines={1}>
                      {formatNumber(w)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyBarText}>Somente a barra</Text>
              )}
            </View>
          </View>
        </ScrollView>

        <Text style={styles.breakdownText}>
          <Text style={styles.breakdownStrong}>Coloque de cada lado: </Text>
          {breakdownText}
        </Text>

        {!result.exact && targetWeight > 0 ? (
          <Text style={styles.remainderNote}>
            Diferença de {formatNumber(Math.abs(result.remainderTotal))} {unit} com as anilhas padrão (total montável: {formatNumber(result.achievedTotal)} {unit}).
          </Text>
        ) : null}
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
    marginBottom: spacing.sm
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    overflow: 'hidden'
  },
  stepperBtn: {
    width: TOUCH_TARGET + 8,
    height: TOUCH_TARGET + 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSurface
  },
  stepperSymbol: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700'
  },
  stepperInput: {
    flex: 1,
    minHeight: TOUCH_TARGET + 4,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: spacing.sm
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  presetChip: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center'
  },
  presetChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  presetText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700'
  },
  presetTextActive: {
    color: colors.text
  },
  calcCard: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md
  },
  summaryRight: {
    alignItems: 'flex-end'
  },
  summaryLabel: {
    color: colors.textMuted,
    fontSize: 12
  },
  summaryValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2
  },
  diagramScroll: {
    minWidth: '100%'
  },
  diagram: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 100,
    paddingVertical: 6,
    paddingHorizontal: 4,
    marginBottom: spacing.sm
  },
  shaft: {
    width: 44,
    height: 10,
    backgroundColor: '#71717a',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4
  },
  collar: {
    width: 10,
    height: 28,
    backgroundColor: colors.primary,
    borderRadius: 2
  },
  sleeve: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 190,
    height: 92,
    paddingLeft: 6,
    paddingRight: 16,
    gap: 4
  },
  sleeveBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 12,
    marginTop: -6,
    backgroundColor: '#52525b',
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4
  },
  plate: {
    zIndex: 1,
    borderRadius: 5,
    backgroundColor: '#d4d4d8',
    borderWidth: 1,
    borderColor: '#fafafa',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2
  },
  plateText: {
    color: '#09090b',
    fontSize: 10,
    fontWeight: '900',
    fontVariant: ['tabular-nums']
  },
  emptyBarText: {
    zIndex: 1,
    color: colors.textMuted,
    fontSize: 12,
    backgroundColor: colors.bgInput,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm
  },
  breakdownText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    fontVariant: ['tabular-nums']
  },
  breakdownStrong: {
    color: colors.text,
    fontWeight: '700'
  },
  remainderNote: {
    color: colors.warmup,
    fontSize: 12,
    lineHeight: 17,
    marginTop: spacing.sm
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
