import { EQUIPMENT_TYPES, EXERCISE_CATALOG, MUSCLE_FILTER_CHIPS, MUSCLE_GROUPS } from '@/core/exercise-catalog';
import type { CatalogExercise, ExerciseLibraryItem, ResolvedExerciseMeta } from '@/types/models';

export function normalizeText(str: string | null | undefined): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getMuscleLabel(muscleId: string | null | undefined): string {
  if (!muscleId) return '';
  return MUSCLE_GROUPS[muscleId]?.label || '';
}

export function getEquipmentLabel(equipId: string | null | undefined): string {
  if (!equipId) return '';
  return EQUIPMENT_TYPES[equipId]?.label || '';
}

export function formatExerciseMetaLine(meta: { primaryMuscle?: string; equipment?: string } | null | undefined): string {
  if (!meta) return '';
  return [getMuscleLabel(meta.primaryMuscle), getEquipmentLabel(meta.equipment)]
    .filter(Boolean)
    .join(' · ');
}

export function getCatalogById(catalogId: string | null | undefined): CatalogExercise | null {
  if (!catalogId) return null;
  return EXERCISE_CATALOG.find((item) => item.id === catalogId) || null;
}

export function getCatalogByName(name: string | null | undefined): CatalogExercise | null {
  const key = normalizeText(name);
  if (!key) return null;
  const exact = EXERCISE_CATALOG.find((item) => normalizeText(item.name) === key);
  if (exact) return exact;
  return EXERCISE_CATALOG.find((item) => item.aliases.some((a) => normalizeText(a) === key)) || null;
}

export function resolveMuscleFilterChipId(muscleId: string | null | undefined): string {
  if (!muscleId || muscleId === 'all') return 'all';
  if (MUSCLE_FILTER_CHIPS.some((chip) => chip.id === muscleId)) return muscleId;
  const match = MUSCLE_FILTER_CHIPS.find(
    (chip) => Array.isArray(chip.muscles) && chip.muscles.includes(muscleId)
  );
  return match ? match.id : 'all';
}

export function getMergedExerciseLibrary(userLibrary: readonly Partial<ExerciseLibraryItem>[] = []): ResolvedExerciseMeta[] {
  const map = new Map<string, ResolvedExerciseMeta>();

  for (const item of EXERCISE_CATALOG) {
    map.set(normalizeText(item.name), {
      catalogId: item.id,
      name: item.name,
      primaryMuscle: item.primaryMuscle,
      secondaryMuscles: [...item.secondaryMuscles],
      equipment: item.equipment,
      type: item.type,
      durationUnit: item.durationUnit,
      defaultRest: item.defaultRest,
      movementId: item.movementId,
      instructions: [...item.instructions],
      cues: [...item.cues],
      isCustom: false
    });
  }

  for (const custom of userLibrary) {
    if (!custom || !custom.name) continue;
    const key = normalizeText(custom.name);
    const catalogMatch = (custom.catalogId ? getCatalogById(custom.catalogId) : null) || getCatalogByName(custom.name);
    const existing = catalogMatch ? map.get(normalizeText(catalogMatch.name)) : map.get(key);

    if (existing) {
      map.set(normalizeText(existing.name), {
        ...existing,
        defaultRest: Number(custom.defaultRest) || existing.defaultRest || 90,
        pinnedNote: custom.pinnedNote || existing.pinnedNote
      });
    } else {
      map.set(key, {
        catalogId: custom.catalogId || undefined,
        name: custom.name.trim(),
        primaryMuscle: custom.primaryMuscle || '',
        secondaryMuscles: Array.isArray(custom.secondaryMuscles) ? [...custom.secondaryMuscles] : [],
        equipment: custom.equipment || '',
        type: custom.type === 'timed' ? 'timed' : 'strength',
        durationUnit: custom.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(custom.defaultRest) || 90,
        movementId: custom.type === 'timed' ? 'cardio' : 'generic',
        instructions: [],
        cues: [],
        isCustom: true,
        pinnedNote: custom.pinnedNote
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function resolveExerciseMetadata(
  exerciseOrName: string | (Partial<ExerciseLibraryItem> & { name?: string }) | null | undefined,
  userLibrary: readonly Partial<ExerciseLibraryItem>[] = []
): ResolvedExerciseMeta {
  const input = typeof exerciseOrName === 'string'
    ? { name: exerciseOrName }
    : (exerciseOrName || {});
  const name = (input.name || '').trim();
  const key = normalizeText(name);

  const catalogMatch = (input.catalogId ? getCatalogById(input.catalogId) : null) || getCatalogByName(name);
  const userMatch = userLibrary.find((item) => normalizeText(item?.name) === key);

  if (catalogMatch) {
    return {
      catalogId: catalogMatch.id,
      name: name || catalogMatch.name,
      primaryMuscle: input.primaryMuscle || userMatch?.primaryMuscle || catalogMatch.primaryMuscle,
      secondaryMuscles: Array.isArray(input.secondaryMuscles) && input.secondaryMuscles.length
        ? [...input.secondaryMuscles]
        : (Array.isArray(userMatch?.secondaryMuscles) && userMatch.secondaryMuscles.length
          ? [...userMatch.secondaryMuscles]
          : [...catalogMatch.secondaryMuscles]),
      equipment: input.equipment || userMatch?.equipment || catalogMatch.equipment,
      type: input.type || userMatch?.type || catalogMatch.type,
      durationUnit: input.durationUnit || userMatch?.durationUnit || catalogMatch.durationUnit,
      defaultRest: Number(input.defaultRest ?? userMatch?.defaultRest) || catalogMatch.defaultRest,
      movementId: catalogMatch.movementId,
      instructions: [...catalogMatch.instructions],
      cues: [...catalogMatch.cues],
      isCustom: false,
      pinnedNote: userMatch?.pinnedNote
    };
  }

  const type = input.type || userMatch?.type || 'strength';
  return {
    catalogId: input.catalogId || userMatch?.catalogId,
    name,
    primaryMuscle: input.primaryMuscle || userMatch?.primaryMuscle || '',
    secondaryMuscles: Array.isArray(input.secondaryMuscles) && input.secondaryMuscles.length
      ? [...input.secondaryMuscles]
      : (Array.isArray(userMatch?.secondaryMuscles) ? [...userMatch.secondaryMuscles] : []),
    equipment: input.equipment || userMatch?.equipment || '',
    type: type === 'timed' ? 'timed' : 'strength',
    durationUnit: (input.durationUnit || userMatch?.durationUnit) === 'min' ? 'min' : 's',
    defaultRest: Number(input.defaultRest ?? userMatch?.defaultRest) || 90,
    movementId: type === 'timed' ? 'cardio' : 'generic',
    instructions: [],
    cues: [],
    isCustom: true,
    pinnedNote: userMatch?.pinnedNote
  };
}

export function searchCatalog({
  query = '',
  muscleFilter = 'all',
  equipment = 'all',
  userLibrary = []
}: {
  query?: string;
  muscleFilter?: string;
  equipment?: string;
  userLibrary?: readonly Partial<ExerciseLibraryItem>[];
} = {}): ResolvedExerciseMeta[] {
  const merged = getMergedExerciseLibrary(userLibrary);
  const qNorm = normalizeText(query);
  const chip = MUSCLE_FILTER_CHIPS.find((c) => c.id === muscleFilter);
  const allowedMuscles = chip?.muscles || null;

  return merged.filter((item) => {
    if (allowedMuscles && allowedMuscles.length) {
      if (!allowedMuscles.includes(item.primaryMuscle)) return false;
    }

    if (equipment && equipment !== 'all' && item.equipment !== equipment) {
      return false;
    }

    if (!qNorm) return true;

    const catalogItem = item.catalogId ? getCatalogById(item.catalogId) : null;
    const haystack = [
      item.name,
      getMuscleLabel(item.primaryMuscle),
      getEquipmentLabel(item.equipment),
      ...(item.secondaryMuscles || []).map(getMuscleLabel),
      ...(catalogItem?.aliases || [])
    ].map(normalizeText).join(' ');

    return haystack.includes(qNorm);
  });
}
