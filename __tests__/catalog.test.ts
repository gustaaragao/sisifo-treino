import { EXERCISE_CATALOG, MUSCLE_GROUPS } from '@/core/exercise-catalog';
import { createDefaultState } from '@/core/default-data';
import { getMergedExerciseLibrary, searchCatalog } from '@/utils/catalog-query';

test('catálogo possui 84 exercícios com IDs e nomes únicos e metadados íntegros', () => {
  expect(EXERCISE_CATALOG).toHaveLength(84);
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const ex of EXERCISE_CATALOG) {
    expect(ids.has(ex.id)).toBe(false);
    expect(names.has(ex.name.toLowerCase())).toBe(false);
    expect(MUSCLE_GROUPS[ex.primaryMuscle]).toBeDefined();
    expect(ex.instructions.length).toBeGreaterThan(0);
    ids.add(ex.id);
    names.add(ex.name.toLowerCase());
  }
});

test('100% dos exercícios da ficha padrão existem no catálogo', () => {
  const state = createDefaultState();
  const ids = new Set(EXERCISE_CATALOG.map((e) => e.id));
  for (const w of state.plans[0].workouts) {
    for (const ex of w.exercises) {
      expect(ex.catalogId).toBeDefined();
      expect(ids.has(ex.catalogId!)).toBe(true);
    }
  }
});

test('busca sem acentos, aliases e filtros funcionam corretamente', () => {
  expect(searchCatalog({ query: 'elevacao lateral' }).some((e) => e.catalogId === 'cat_elevacao_lateral')).toBe(true);
  expect(searchCatalog({ query: 'bench press' }).some((e) => e.catalogId === 'cat_supino_reto')).toBe(true);
  expect(searchCatalog({ muscleFilter: 'chest', equipment: 'barbell' }).length).toBeGreaterThan(0);

  const merged = getMergedExerciseLibrary([
    { name: 'Exercício Custom', type: 'strength', durationUnit: 's', defaultRest: 60 }
  ]);
  expect(merged.some((e) => e.name === 'Exercício Custom' && e.isCustom)).toBe(true);
});
