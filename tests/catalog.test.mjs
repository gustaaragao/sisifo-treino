import assert from 'node:assert/strict';
import test from 'node:test';

import { createDefaultWorkouts } from '../src/core/default-data.js';
import {
  EQUIPMENT_TYPES,
  EXERCISE_CATALOG,
  MUSCLE_FILTER_CHIPS,
  MUSCLE_GROUPS
} from '../src/core/exercise-catalog.js';
import {
  getMergedExerciseLibrary,
  normalizeSearchText,
  resolveExerciseMetadata,
  resolveMuscleFilterChipId,
  searchCatalog
} from '../src/utils/catalog-query.js';
import { estimateOneRepMax } from '../src/utils/workout-math.js';

const EXPECTED_MOVEMENTS = new Set([
  'press_horizontal', 'press_incline', 'press_vertical', 'fly', 'dip',
  'pulldown', 'row_horizontal', 'face_pull', 'shrug', 'lateral_raise',
  'curl', 'triceps_ext', 'squat', 'leg_press', 'lunge', 'hip_hinge',
  'hip_thrust', 'leg_extension', 'leg_curl', 'calf_raise',
  'core_flexion', 'plank', 'cardio', 'generic'
]);

test('catálogo possui IDs e nomes únicos e metadados íntegros', () => {
  assert.ok(EXERCISE_CATALOG.length >= 80, `Esperado >= 80 exercícios, obtido ${EXERCISE_CATALOG.length}`);
  const ids = new Set();
  const names = new Set();

  for (const item of EXERCISE_CATALOG) {
    assert.ok(item.id && !ids.has(item.id), `ID duplicado ou vazio: ${item.id}`);
    ids.add(item.id);

    const normName = normalizeSearchText(item.name);
    assert.ok(normName && !names.has(normName), `Nome duplicado ou vazio: ${item.name}`);
    names.add(normName);

    assert.ok(MUSCLE_GROUPS[item.primaryMuscle], `Músculo primário inválido em ${item.id}: ${item.primaryMuscle}`);
    for (const sec of item.secondaryMuscles || []) {
      assert.ok(MUSCLE_GROUPS[sec], `Músculo secundário inválido em ${item.id}: ${sec}`);
    }
    assert.ok(EQUIPMENT_TYPES[item.equipment], `Equipamento inválido em ${item.id}: ${item.equipment}`);
    assert.ok(EXPECTED_MOVEMENTS.has(item.movementId), `movementId inválido em ${item.id}: ${item.movementId}`);
    assert.ok(Array.isArray(item.instructions) && item.instructions.length >= 2, `Instruções insuficientes em ${item.id}`);
  }
});

test('100% dos exercícios das fichas padrão existem no catálogo com match exato', () => {
  const workouts = createDefaultWorkouts();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      assert.ok(ex.catalogId, `Exercício padrão sem catalogId: ${ex.name}`);
      const meta = resolveExerciseMetadata(ex);
      assert.equal(meta.catalogId, ex.catalogId, `Mismatch de catalogId para ${ex.name}`);
      assert.equal(meta.isCustom, false);
      assert.ok(meta.primaryMuscle);
      assert.ok(meta.instructions.length >= 2);
    }
  }
});

test('busca sem acentos, aliases, filtros por grupo muscular e equipamento funcionam', () => {
  const byAlias = searchCatalog({ query: 'bench press' });
  assert.ok(byAlias.some((e) => e.id === 'cat_supino_reto'));

  const noAccent = searchCatalog({ query: 'triceps' });
  assert.ok(noAccent.some((e) => e.id === 'cat_triceps_corda'));

  const backOnly = searchCatalog({ muscleFilter: 'back' });
  assert.ok(backOnly.some((e) => e.id === 'cat_puxada_frontal'));
  assert.ok(backOnly.some((e) => e.id === 'cat_remada_curvada'));
  assert.ok(!backOnly.some((e) => e.id === 'cat_cadeira_extensora'));

  const cableChest = searchCatalog({ muscleFilter: 'chest', equipment: 'cable' });
  assert.ok(cableChest.some((e) => e.id === 'cat_crucifixo_crossover'));
  assert.ok(cableChest.every((e) => e.equipment === 'cable'));

  assert.ok(MUSCLE_FILTER_CHIPS.some((c) => c.id === 'all'));

  // Músculos compostos mapeiam para seu chip agregador (usado no swap de exercício)
  assert.equal(resolveMuscleFilterChipId('lats'), 'back');
  assert.equal(resolveMuscleFilterChipId('upper_back'), 'back');
  assert.equal(resolveMuscleFilterChipId('adductors'), 'adductors_abductors');
  assert.equal(resolveMuscleFilterChipId('chest'), 'chest');
  assert.equal(resolveMuscleFilterChipId('unknown_id'), 'all');
  const byLats = searchCatalog({ muscleFilter: 'lats' });
  assert.equal(byLats.length, backOnly.length);
});

test('mesclagem com biblioteca customizada preserva exercícios do usuário sem duplicar catálogo', () => {
  const userLib = [
    { name: 'Supino reto', type: 'strength', durationUnit: 's', defaultRest: 150 },
    { name: 'Agachamento Zercher', type: 'strength', durationUnit: 's', defaultRest: 120, primaryMuscle: 'quadriceps', equipment: 'barbell' }
  ];
  const merged = getMergedExerciseLibrary(userLib);
  const supinoMatches = merged.filter((e) => e.name.toLowerCase() === 'supino reto');
  assert.equal(supinoMatches.length, 1);
  assert.equal(supinoMatches[0].defaultRest, 150);
  assert.equal(supinoMatches[0].primaryMuscle, 'chest');

  const custom = merged.find((e) => e.name === 'Agachamento Zercher');
  assert.ok(custom);
  assert.equal(custom.isCustom, true);
  assert.equal(custom.primaryMuscle, 'quadriceps');
});

test('estimateOneRepMax calcula 1RM estimado corretamente pela fórmula de Epley', () => {
  assert.equal(estimateOneRepMax(100, 1), 100);
  assert.equal(estimateOneRepMax(100, 10), 133.33);
  assert.equal(estimateOneRepMax(0, 10), 0);
  assert.equal(estimateOneRepMax(80, 0), 0);
});
