import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Badge, BottomSheetModal, Button, SegmentedControl } from '@/components/ui';
import { ExercisePickerModal } from '@/components/modals/ExercisePickerModal';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS } from '@/core/exercise-catalog';
import { store, useAppStore } from '@/core/store';
import type { ExerciseTemplateLike } from '@/services/workout-session';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type {
  DurationUnit,
  ExerciseTemplate,
  ExerciseType,
  ResolvedExerciseMeta
} from '@/types/models';
import {
  formatExerciseMetaLine,
  resolveExerciseMetadata,
  searchCatalog
} from '@/utils/catalog-query';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';

export interface ExerciseFormModalProps {
  visible: boolean;
  workoutId: string;
  exerciseId?: string | null;
  prefill?: Partial<ExerciseTemplateLike> | null;
  onClose: () => void;
  onSaved?: () => void;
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

const TYPE_OPTIONS: readonly { value: ExerciseType; label: string }[] = [
  { value: 'strength', label: 'Carga e reps' },
  { value: 'timed', label: 'Cardio / Tempo' }
];

const DURATION_OPTIONS: readonly { value: DurationUnit; label: string }[] = [
  { value: 's', label: 'Segundos (s)' },
  { value: 'min', label: 'Minutos (min)' }
];

export function ExerciseFormModal({
  visible,
  workoutId,
  exerciseId = null,
  prefill = null,
  onClose,
  onSaved
}: ExerciseFormModalProps): React.JSX.Element {
  const { state } = useAppStore();

  const workout = useMemo(
    () => store.getWorkouts().find((w) => w.id === workoutId) || null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workoutId, state.activePlanId, state.plans]
  );

  const existing = useMemo(
    () => (exerciseId && workout ? workout.exercises.find((e) => e.id === exerciseId) || null : null),
    [exerciseId, workout]
  );

  const [name, setName] = useState('');
  const [catalogId, setCatalogId] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState('');
  const [secondaryMuscles, setSecondaryMuscles] = useState<string[]>([]);
  const [equipment, setEquipment] = useState('');
  const [exType, setExType] = useState<ExerciseType>('strength');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('s');
  const [setsText, setSetsText] = useState('3');
  const [reps, setReps] = useState('8-12');
  const [restText, setRestText] = useState('90');
  const [notes, setNotes] = useState('');

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMuscleMenu, setShowMuscleMenu] = useState(false);
  const [showEquipMenu, setShowEquipMenu] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const prevInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!visible) {
      prevInitKeyRef.current = null;
      return;
    }
    const initKey = `${workoutId}|${exerciseId || ''}`;
    if (prevInitKeyRef.current === initKey) return;
    prevInitKeyRef.current = initKey;

    const source: Partial<ExerciseTemplateLike> = prefill || existing || {};
    const resolved = source.name ? resolveExerciseMetadata(source, state.exerciseLibrary) : null;

    const nextType: ExerciseType = (source.type || resolved?.type) === 'timed' ? 'timed' : 'strength';
    const nextDur: DurationUnit = (source.durationUnit || resolved?.durationUnit) === 'min' ? 'min' : 's';
    const nextSets = existing?.sets ?? prefill?.sets ?? (nextType === 'timed' ? 1 : 3);
    const nextReps = existing?.reps ?? prefill?.reps ?? (
      nextType === 'timed'
        ? (nextDur === 'min' ? '20-30 min' : '30-60 s')
        : '8-12'
    );
    const nextRest = source.rest ?? source.defaultRest ?? resolved?.defaultRest ?? state.settings.defaultRest ?? 90;

    setName(source.name || '');
    setCatalogId(source.catalogId || resolved?.catalogId || '');
    setPrimaryMuscle(source.primaryMuscle || resolved?.primaryMuscle || '');
    setSecondaryMuscles(
      Array.isArray(source.secondaryMuscles)
        ? [...source.secondaryMuscles]
        : (Array.isArray(resolved?.secondaryMuscles) ? [...resolved.secondaryMuscles] : [])
    );
    setEquipment(source.equipment || resolved?.equipment || '');
    setExType(nextType);
    setDurationUnit(nextDur);
    setSetsText(String(nextSets));
    setReps(nextReps);
    setRestText(String(nextRest));
    setNotes(existing?.notes ?? prefill?.notes ?? '');
    setShowSuggestions(false);
    setShowMuscleMenu(false);
    setShowEquipMenu(false);
    setPickerOpen(false);
  }, [visible, workoutId, exerciseId, existing, prefill, state.exerciseLibrary, state.settings.defaultRest]);

  const muscleOptions = useMemo(() => Object.values(MUSCLE_GROUPS), []);
  const equipmentOptions = useMemo(() => Object.values(EQUIPMENT_TYPES), []);

  const suggestions = useMemo(() => {
    if (!showSuggestions) return [];
    return searchCatalog({
      query: name,
      userLibrary: state.exerciseLibrary
    }).slice(0, 8);
  }, [showSuggestions, name, state.exerciseLibrary]);

  const selectedMuscleLabel = primaryMuscle
    ? MUSCLE_GROUPS[primaryMuscle]?.label || 'Não definido'
    : 'Não definido';

  const selectedEquipmentLabel = equipment
    ? EQUIPMENT_TYPES[equipment]?.label || 'Não definido'
    : 'Não definido';

  const applyCatalogItem = (item: ResolvedExerciseMeta) => {
    setName(item.name);
    setCatalogId(item.catalogId || '');
    setExType(item.type === 'timed' ? 'timed' : 'strength');
    setDurationUnit(item.durationUnit === 'min' ? 'min' : 's');
    setRestText(String(item.defaultRest || state.settings.defaultRest || 90));
    if (item.primaryMuscle) setPrimaryMuscle(item.primaryMuscle);
    if (item.equipment) setEquipment(item.equipment);
    setSecondaryMuscles(Array.isArray(item.secondaryMuscles) ? [...item.secondaryMuscles] : []);
    if (!existing) {
      if (item.type === 'timed') {
        setReps(item.durationUnit === 'min' ? '20-30 min' : '30-60 s');
      } else if (reps.includes('min') || reps.includes(' s')) {
        setReps('8-12');
      }
    }
    setShowSuggestions(false);
  };

  const handleSave = () => {
    if (!workout) {
      showToast('Treino não encontrado.', true);
      return;
    }
    const cleanName = name.trim();
    if (!cleanName) {
      showToast('Informe o nome do exercício.', true);
      return;
    }

    const parsedSets = Math.max(1, Math.min(20, Math.round(Number(setsText) || 1)));
    const parsedRest = Math.max(0, Math.min(600, Math.round(Number(restText) || 0)));

    const payload: ExerciseTemplate = {
      id: existing ? existing.id : uid('ex'),
      name: cleanName,
      type: exType,
      sets: parsedSets,
      reps: reps.trim() || (exType === 'timed' ? (durationUnit === 'min' ? '20-30 min' : '30-60 s') : '8-12'),
      durationUnit,
      rest: parsedRest,
      notes: notes.trim()
    };

    const resolvedByName = resolveExerciseMetadata(
      {
        name: cleanName,
        catalogId: catalogId || undefined
      },
      store.state.exerciseLibrary
    );

    const finalCatalogId = catalogId || resolvedByName.catalogId || '';
    if (finalCatalogId) payload.catalogId = finalCatalogId;
    if (primaryMuscle) payload.primaryMuscle = primaryMuscle;
    if (equipment) payload.equipment = equipment;
    if (secondaryMuscles.length > 0) payload.secondaryMuscles = secondaryMuscles;

    if (existing) {
      delete existing.catalogId;
      delete existing.primaryMuscle;
      delete existing.secondaryMuscles;
      delete existing.equipment;
      Object.assign(existing, payload);
    } else {
      workout.exercises.push(payload);
    }

    store.registerExerciseInLibrary(payload);
    store.getActivePlan().updatedAt = new Date().toISOString();
    store.persist({ render: true });
    showToast(existing ? 'Exercício atualizado!' : 'Exercício adicionado!');
    onSaved?.();
    onClose();
  };

  if (visible && pickerOpen) {
    return (
      <ExercisePickerModal
        visible={true}
        initialQuery={name.trim()}
        title="Escolher da biblioteca"
        onClose={() => setPickerOpen(false)}
        onSelect={(chosen) => {
          applyCatalogItem(chosen);
          setPickerOpen(false);
        }}
        onCreateCustom={(customQuery) => {
          if (customQuery) {
            setName(customQuery);
            setCatalogId('');
          }
          setPickerOpen(false);
        }}
      />
    );
  }

  const footer = (
    <View style={styles.footerRow}>
      <Button
        title="Cancelar"
        variant="secondary"
        onPress={onClose}
        style={styles.footerBtn}
      />
      <Button
        title="Salvar exercício"
        variant="primary"
        onPress={handleSave}
        style={styles.footerBtn}
      />
    </View>
  );

  return (
    <BottomSheetModal
      visible={visible && Boolean(workout)}
      title={existing ? 'Editar exercício' : 'Adicionar exercício'}
      onClose={onClose}
      footer={footer}
      maxHeightRatio={0.92}
    >
      <View style={styles.pickerBtnWrap}>
        <Button
          title="Explorar biblioteca com filtros e guia visual"
          variant="secondary"
          size="sm"
          block
          onPress={() => setPickerOpen(true)}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Nome do exercício</Text>
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            setCatalogId('');
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
          placeholder="Digite ou escolha da biblioteca..."
          placeholderTextColor={colors.textSubtle}
          autoCorrect={false}
          style={styles.input}
        />

        {showSuggestions && suggestions.length > 0 ? (
          <View style={styles.autocompleteList}>
            {suggestions.map((item) => {
              const metaLine = formatExerciseMetaLine(item);
              const key = item.catalogId || `ac_${item.name.toLowerCase()}`;
              return (
                <Pressable
                  key={key}
                  onPress={() => applyCatalogItem(item)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.autocompleteOption, pressed && styles.pressed]}
                >
                  <View style={styles.autocompleteTextWrap}>
                    <Text style={styles.autocompleteTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {metaLine ? (
                      <Text style={styles.autocompleteSub} numberOfLines={1}>
                        {metaLine}
                      </Text>
                    ) : null}
                  </View>
                  <Badge label={item.type === 'timed' ? `Tempo (${item.durationUnit})` : 'Força'} />
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Grupo muscular</Text>
          <Pressable
            onPress={() => {
              setShowMuscleMenu((prev) => !prev);
              setShowEquipMenu(false);
              setShowSuggestions(false);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.selectTrigger, pressed && styles.pressed]}
          >
            <Text style={styles.selectText} numberOfLines={1}>
              {selectedMuscleLabel}
            </Text>
            <ChevronDownIcon rotated={showMuscleMenu} />
          </Pressable>
        </View>

        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Equipamento</Text>
          <Pressable
            onPress={() => {
              setShowEquipMenu((prev) => !prev);
              setShowMuscleMenu(false);
              setShowSuggestions(false);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.selectTrigger, pressed && styles.pressed]}
          >
            <Text style={styles.selectText} numberOfLines={1}>
              {selectedEquipmentLabel}
            </Text>
            <ChevronDownIcon rotated={showEquipMenu} />
          </Pressable>
        </View>
      </View>

      {showMuscleMenu ? (
        <View style={styles.dropdownPanel}>
          <Pressable
            onPress={() => {
              setPrimaryMuscle('');
              setShowMuscleMenu(false);
            }}
            style={[styles.dropdownOption, !primaryMuscle && styles.dropdownOptionActive]}
          >
            <Text style={[styles.dropdownOptionText, !primaryMuscle && styles.dropdownOptionTextActive]}>
              Não definido
            </Text>
          </Pressable>
          {muscleOptions.map((m) => {
            const active = m.id === primaryMuscle;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  setPrimaryMuscle(m.id);
                  setShowMuscleMenu(false);
                }}
                style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
              >
                <Text style={[styles.dropdownOptionText, active && styles.dropdownOptionTextActive]}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {showEquipMenu ? (
        <View style={styles.dropdownPanel}>
          <Pressable
            onPress={() => {
              setEquipment('');
              setShowEquipMenu(false);
            }}
            style={[styles.dropdownOption, !equipment && styles.dropdownOptionActive]}
          >
            <Text style={[styles.dropdownOptionText, !equipment && styles.dropdownOptionTextActive]}>
              Não definido
            </Text>
          </Pressable>
          {equipmentOptions.map((eq) => {
            const active = eq.id === equipment;
            return (
              <Pressable
                key={eq.id}
                onPress={() => {
                  setEquipment(eq.id);
                  setShowEquipMenu(false);
                }}
                style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
              >
                <Text style={[styles.dropdownOptionText, active && styles.dropdownOptionTextActive]}>
                  {eq.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={styles.field}>
        <Text style={styles.label}>Tipo de registro</Text>
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={exType}
          onChange={(next) => {
            setExType(next);
            setShowSuggestions(false);
          }}
        />
      </View>

      <View style={styles.row2}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>Número de séries</Text>
          <TextInput
            value={setsText}
            onChangeText={setSetsText}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            style={[styles.input, styles.tabular]}
          />
        </View>

        <View style={[styles.field, styles.halfCol]}>
          <Text style={styles.label}>
            {exType === 'timed' ? 'Duração alvo' : 'Faixa de repetições'}
          </Text>
          <TextInput
            value={reps}
            onChangeText={setReps}
            placeholder={exType === 'timed' ? 'Ex.: 25-35 min ou 45 s' : 'Ex.: 8-12'}
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
        </View>
      </View>

      {exType === 'timed' ? (
        <View style={styles.field}>
          <Text style={styles.label}>Unidade de tempo</Text>
          <SegmentedControl
            options={DURATION_OPTIONS}
            value={durationUnit}
            onChange={setDurationUnit}
          />
        </View>
      ) : null}

      <View style={styles.field}>
        <Text style={styles.label}>Descanso (segundos)</Text>
        <TextInput
          value={restText}
          onChangeText={setRestText}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus
          style={[styles.input, styles.tabular]}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Observações (opcional)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: Controle na descida, banco 30°..."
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
  pickerBtnWrap: {
    marginBottom: spacing.md
  },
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
    minHeight: 80
  },
  tabular: {
    fontVariant: ['tabular-nums']
  },
  selectTrigger: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6
  },
  selectText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600'
  },
  dropdownPanel: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    overflow: 'hidden'
  },
  dropdownOption: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border
  },
  dropdownOptionActive: {
    backgroundColor: colors.primarySoft
  },
  dropdownOptionText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600'
  },
  dropdownOptionTextActive: {
    color: colors.text,
    fontWeight: '700'
  },
  autocompleteList: {
    marginTop: 6,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    overflow: 'hidden'
  },
  autocompleteOption: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border
  },
  autocompleteTextWrap: {
    flex: 1,
    minWidth: 0
  },
  autocompleteTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  autocompleteSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 1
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
