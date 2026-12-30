import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Badge, BottomSheetModal, Button, EmptyState } from '@/components/ui';
import { ExerciseDetailModal } from '@/components/modals/ExerciseDetailModal';
import { EQUIPMENT_TYPES, MUSCLE_FILTER_CHIPS } from '@/core/exercise-catalog';
import { useAppStore } from '@/core/store';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { ResolvedExerciseMeta } from '@/types/models';
import {
  formatExerciseMetaLine,
  resolveMuscleFilterChipId,
  searchCatalog
} from '@/utils/catalog-query';

export interface ExercisePickerModalProps {
  visible: boolean;
  title?: string;
  initialQuery?: string;
  initialMuscle?: string;
  initialEquipment?: string;
  onClose: () => void;
  onSelect: (meta: ResolvedExerciseMeta) => void;
  onCreateCustom?: (query: string) => void;
}

function InfoIcon({ color = colors.textMuted }: { color?: string }): React.JSX.Element {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
      <Path d="M12 11v5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={12} cy={7.75} r={1.1} fill={color} />
    </Svg>
  );
}

function ChevronDownIcon({ rotated = false }: { rotated?: boolean }): React.JSX.Element {
  return (
    <Svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      style={rotated ? { transform: [{ rotate: '180deg' }] } : undefined}
    >
      <Path
        d="M6 9l6 6 6-6"
        stroke={colors.textMuted}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ExercisePickerModal({
  visible,
  title = 'Biblioteca de exercícios',
  initialQuery = '',
  initialMuscle = 'all',
  initialEquipment = 'all',
  onClose,
  onSelect,
  onCreateCustom
}: ExercisePickerModalProps): React.JSX.Element {
  const { state } = useAppStore();
  const [query, setQuery] = useState(initialQuery);
  const [muscleFilter, setMuscleFilter] = useState(() => resolveMuscleFilterChipId(initialMuscle));
  const [equipmentFilter, setEquipmentFilter] = useState(initialEquipment);
  const [showEquipmentMenu, setShowEquipmentMenu] = useState(false);
  const [detailItem, setDetailItem] = useState<ResolvedExerciseMeta | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery(initialQuery);
      setMuscleFilter(resolveMuscleFilterChipId(initialMuscle));
      setEquipmentFilter(initialEquipment || 'all');
      setShowEquipmentMenu(false);
      setDetailItem(null);
    }
  }, [visible, initialQuery, initialMuscle, initialEquipment]);

  const equipmentOptions = useMemo(() => [
    { id: 'all', label: 'Todos os equipamentos' },
    ...Object.values(EQUIPMENT_TYPES)
  ], []);

  const currentEquipmentLabel = useMemo(() => (
    equipmentOptions.find((eq) => eq.id === equipmentFilter)?.label || 'Todos os equipamentos'
  ), [equipmentOptions, equipmentFilter]);

  const results = useMemo(() => searchCatalog({
    query,
    muscleFilter,
    equipment: equipmentFilter,
    userLibrary: state.exerciseLibrary
  }), [query, muscleFilter, equipmentFilter, state.exerciseLibrary]);

  const handleCloseAll = () => {
    setDetailItem(null);
    onClose();
  };

  if (visible && detailItem) {
    return (
      <ExerciseDetailModal
        visible={true}
        exercise={detailItem}
        initialTab="howto"
        onClose={handleCloseAll}
        onBack={() => setDetailItem(null)}
        onSelect={(chosen) => {
          setDetailItem(null);
          onSelect(chosen);
          onClose();
        }}
        selectLabel="Usar este exercício"
      />
    );
  }

  const footer = onCreateCustom ? (
    <Button
      title="Criar exercício personalizado"
      variant="secondary"
      block
      onPress={() => {
        const trimmed = query.trim();
        onClose();
        onCreateCustom(trimmed);
      }}
    />
  ) : undefined;

  return (
    <BottomSheetModal
      visible={visible}
      title={title}
      subtitle={`${results.length} exercício(s) encontrado(s)`}
      onClose={handleCloseAll}
      footer={footer}
      maxHeightRatio={0.92}
    >
      <View style={styles.controls}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome, músculo ou equipamento..."
          placeholderTextColor={colors.textSubtle}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Buscar exercício"
          style={styles.searchInput}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          accessibilityLabel="Filtrar por grupo muscular"
        >
          {MUSCLE_FILTER_CHIPS.map((chip) => {
            const active = chip.id === muscleFilter;
            return (
              <Pressable
                key={chip.id}
                onPress={() => setMuscleFilter(chip.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.chip,
                  active && styles.chipActive,
                  pressed && styles.pressed
                ]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.equipWrap}>
          <Pressable
            onPress={() => setShowEquipmentMenu((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel="Filtrar por equipamento"
            style={({ pressed }) => [styles.equipTrigger, pressed && styles.pressed]}
          >
            <Text style={styles.equipTriggerText} numberOfLines={1}>
              {currentEquipmentLabel}
            </Text>
            <ChevronDownIcon rotated={showEquipmentMenu} />
          </Pressable>

          {showEquipmentMenu ? (
            <View style={styles.equipDropdown}>
              {equipmentOptions.map((eq) => {
                const selected = eq.id === equipmentFilter;
                return (
                  <Pressable
                    key={eq.id}
                    onPress={() => {
                      setEquipmentFilter(eq.id);
                      setShowEquipmentMenu(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.equipOption,
                      selected && styles.equipOptionActive,
                      pressed && styles.pressed
                    ]}
                  >
                    <Text style={[styles.equipOptionText, selected && styles.equipOptionTextActive]}>
                      {eq.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>

      {results.length === 0 ? (
        <EmptyState
          title="Nenhum exercício encontrado"
          message="Tente outro termo ou ajuste os filtros de músculo e equipamento."
        />
      ) : (
        <View style={styles.resultsList}>
          {results.map((item) => {
            const metaLine = formatExerciseMetaLine(item);
            const key = item.catalogId || `custom_${item.name.toLowerCase()}`;
            return (
              <View key={key} style={styles.itemRow}>
                <Pressable
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Selecionar ${item.name}`}
                  style={({ pressed }) => [styles.itemMain, pressed && styles.pressed]}
                >
                  <View style={styles.itemTitleRow}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    {item.isCustom ? <Badge label="Personalizado" /> : null}
                    {item.type === 'timed' ? <Badge label={`Tempo (${item.durationUnit})`} /> : null}
                  </View>
                  <Text style={styles.itemSub} numberOfLines={1}>
                    {metaLine || 'Exercício'} · Descanso {item.defaultRest}s
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setDetailItem(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver instruções de ${item.name}`}
                  style={({ pressed }) => [styles.infoBtn, pressed && styles.pressed]}
                >
                  <InfoIcon color={colors.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  controls: {
    marginBottom: spacing.md,
    gap: 10
  },
  searchInput: {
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
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2
  },
  chip: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center'
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700'
  },
  chipTextActive: {
    color: colors.text
  },
  equipWrap: {
    gap: 6
  },
  equipTrigger: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  equipTriggerText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600'
  },
  equipDropdown: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    overflow: 'hidden'
  },
  equipOption: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border
  },
  equipOptionActive: {
    backgroundColor: colors.primarySoft
  },
  equipOptionText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600'
  },
  equipOptionTextActive: {
    color: colors.text,
    fontWeight: '700'
  },
  resultsList: {
    gap: spacing.sm,
    paddingBottom: spacing.xs
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    paddingRight: 6,
    paddingVertical: 6
  },
  itemMain: {
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 4
  },
  itemTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6
  },
  itemTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  itemSub: {
    color: colors.textMuted,
    fontSize: 12
  },
  infoBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgElevated
  },
  pressed: {
    opacity: 0.72
  }
});
