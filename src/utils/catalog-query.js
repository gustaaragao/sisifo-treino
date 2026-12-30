import {
  EQUIPMENT_TYPES,
  EXERCISE_CATALOG,
  MUSCLE_FILTER_CHIPS,
  MUSCLE_GROUPS
} from '../core/exercise-catalog.js';

export function normalizeSearchText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getMuscleLabel(muscleId) {
  return MUSCLE_GROUPS[muscleId]?.label || '';
}

export function getEquipmentLabel(equipmentId) {
  return EQUIPMENT_TYPES[equipmentId]?.label || '';
}

export function findCatalogExerciseById(catalogId) {
  if (!catalogId) return null;
  return EXERCISE_CATALOG.find((item) => item.id === catalogId) || null;
}

export function findCatalogExerciseByName(name) {
  const key = normalizeSearchText(name);
  if (!key) return null;

  const exact = EXERCISE_CATALOG.find((item) => normalizeSearchText(item.name) === key);
  if (exact) return exact;

  return EXERCISE_CATALOG.find((item) =>
    (item.aliases || []).some((alias) => normalizeSearchText(alias) === key)
  ) || null;
}

/**
 * Mescla o catálogo embutido (read-only) com os exercícios customizados / preferências
 * da biblioteca do usuário (`state.exerciseLibrary`).
 */
export function getMergedExerciseLibrary(userLibrary = []) {
  const byKey = new Map();

  for (const item of EXERCISE_CATALOG) {
    byKey.set(normalizeSearchText(item.name), {
      ...item,
      catalogId: item.id,
      isCustom: false
    });
  }

  for (const u of userLibrary || []) {
    if (!u || !u.name) continue;
    const key = normalizeSearchText(u.name);
    const catalogMatch = (u.catalogId && findCatalogExerciseById(u.catalogId)) || byKey.get(key) || findCatalogExerciseByName(u.name);

    if (catalogMatch) {
      const targetKey = normalizeSearchText(catalogMatch.name);
      const merged = {
        ...catalogMatch,
        catalogId: catalogMatch.id,
        name: u.name.trim(),
        type: u.type === 'timed' ? 'timed' : (u.type === 'strength' ? 'strength' : catalogMatch.type),
        durationUnit: u.durationUnit === 'min' ? 'min' : (u.durationUnit === 's' ? 's' : catalogMatch.durationUnit),
        defaultRest: Number(u.defaultRest) || catalogMatch.defaultRest || 90,
        primaryMuscle: u.primaryMuscle || catalogMatch.primaryMuscle,
        secondaryMuscles: Array.isArray(u.secondaryMuscles) && u.secondaryMuscles.length
          ? u.secondaryMuscles
          : catalogMatch.secondaryMuscles,
        equipment: u.equipment || catalogMatch.equipment,
        isCustom: false
      };
      byKey.set(targetKey, merged);
    } else {
      byKey.set(key, {
        id: null,
        catalogId: null,
        name: u.name.trim(),
        aliases: [],
        primaryMuscle: u.primaryMuscle || 'other',
        secondaryMuscles: Array.isArray(u.secondaryMuscles) ? u.secondaryMuscles : [],
        equipment: u.equipment || 'other',
        type: u.type === 'timed' ? 'timed' : 'strength',
        durationUnit: u.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(u.defaultRest) || 90,
        movementId: u.type === 'timed' ? 'cardio' : 'generic',
        instructions: [],
        cues: [],
        isCustom: true
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Resolve metadados completos (músculos, equipamento, instruções, animação) para qualquer
 * exercício (Template, SessionExercise ou nome em string), com 100% de retrocompatibilidade.
 */
export function resolveExerciseMetadata(exerciseOrName, userLibrary = []) {
  const isObj = exerciseOrName && typeof exerciseOrName === 'object';
  const rawName = isObj ? (exerciseOrName.name || '') : String(exerciseOrName || '');
  const catalogId = isObj ? exerciseOrName.catalogId : null;

  const catalogMatch = findCatalogExerciseById(catalogId) || findCatalogExerciseByName(rawName);
  const key = normalizeSearchText(rawName);
  const userMatch = (userLibrary || []).find((item) =>
    (catalogId && item.catalogId === catalogId) || normalizeSearchText(item.name) === key
  );

  if (catalogMatch) {
    return {
      ...catalogMatch,
      catalogId: catalogMatch.id,
      name: rawName.trim() || catalogMatch.name,
      primaryMuscle: (isObj && exerciseOrName.primaryMuscle) || userMatch?.primaryMuscle || catalogMatch.primaryMuscle,
      secondaryMuscles: (isObj && Array.isArray(exerciseOrName.secondaryMuscles) && exerciseOrName.secondaryMuscles.length)
        ? exerciseOrName.secondaryMuscles
        : (userMatch?.secondaryMuscles?.length ? userMatch.secondaryMuscles : catalogMatch.secondaryMuscles),
      equipment: (isObj && exerciseOrName.equipment) || userMatch?.equipment || catalogMatch.equipment,
      type: (isObj && exerciseOrName.type) || userMatch?.type || catalogMatch.type,
      durationUnit: (isObj && exerciseOrName.durationUnit) || userMatch?.durationUnit || catalogMatch.durationUnit,
      defaultRest: (isObj && Number(exerciseOrName.rest)) || userMatch?.defaultRest || catalogMatch.defaultRest,
      isCustom: false
    };
  }

  const fallbackType = (isObj && exerciseOrName.type === 'timed') || userMatch?.type === 'timed' ? 'timed' : 'strength';
  return {
    id: null,
    catalogId: null,
    name: rawName.trim() || 'Exercício',
    aliases: [],
    primaryMuscle: (isObj && exerciseOrName.primaryMuscle) || userMatch?.primaryMuscle || '',
    secondaryMuscles: (isObj && exerciseOrName.secondaryMuscles) || userMatch?.secondaryMuscles || [],
    equipment: (isObj && exerciseOrName.equipment) || userMatch?.equipment || '',
    type: fallbackType,
    durationUnit: (isObj && exerciseOrName.durationUnit) || userMatch?.durationUnit || 's',
    defaultRest: (isObj && Number(exerciseOrName.rest)) || userMatch?.defaultRest || 90,
    movementId: fallbackType === 'timed' ? 'cardio' : 'generic',
    instructions: [],
    cues: [],
    isCustom: true
  };
}

export function resolveMuscleFilterChipId(muscleOrChipId) {
  if (!muscleOrChipId || muscleOrChipId === 'all') return 'all';
  const direct = MUSCLE_FILTER_CHIPS.find((c) => c.id === muscleOrChipId);
  if (direct) return direct.id;
  const group = MUSCLE_FILTER_CHIPS.find((c) => Array.isArray(c.muscles) && c.muscles.includes(muscleOrChipId));
  return group ? group.id : 'all';
}

/**
 * Filtra exercícios mesclados por texto (sem acento, cobrindo nome, aliases, músculo e equipamento),
 * chip de grupo muscular e equipamento.
 */
export function searchCatalog({ query = '', muscleFilter = 'all', equipment = 'all', userLibrary = [] } = {}) {
  const merged = getMergedExerciseLibrary(userLibrary);
  const q = normalizeSearchText(query);

  const chipId = resolveMuscleFilterChipId(muscleFilter);
  const chip = MUSCLE_FILTER_CHIPS.find((c) => c.id === chipId);
  const allowedMuscles = chip && Array.isArray(chip.muscles) ? chip.muscles : null;

  return merged.filter((item) => {
    if (allowedMuscles) {
      const hitPrimary = allowedMuscles.includes(item.primaryMuscle);
      const hitSecondary = (item.secondaryMuscles || []).some((m) => allowedMuscles.includes(m));
      if (!hitPrimary && !hitSecondary) return false;
    }

    if (equipment && equipment !== 'all' && item.equipment !== equipment) {
      return false;
    }

    if (!q) return true;

    const haystack = [
      item.name,
      ...(item.aliases || []),
      getMuscleLabel(item.primaryMuscle),
      ...(item.secondaryMuscles || []).map(getMuscleLabel),
      getEquipmentLabel(item.equipment)
    ].map(normalizeSearchText).join(' ');

    return haystack.includes(q);
  });
}

export function formatExerciseMetaLine(meta) {
  if (!meta) return '';
  const parts = [];
  const muscle = getMuscleLabel(meta.primaryMuscle);
  const equip = getEquipmentLabel(meta.equipment);
  if (muscle) parts.push(muscle);
  if (equip) parts.push(equip);
  return parts.join(' · ');
}
