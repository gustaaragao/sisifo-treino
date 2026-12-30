import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createDefaultState,
  DEFAULT_PLAN_ID,
  DEFAULT_PLAN_NAME,
  LEGACY_DEFAULT_PLAN_ID,
  STATE_SCHEMA_VERSION
} from '../src/core/default-data.js';
import { storage } from '../src/core/storage.js';
import { normalizeState, store } from '../src/core/store.js';

function makeUntouchedLegacyPlan() {
  const mkEx = (prefix, count) =>
    Array.from({ length: count }, (_, i) => ({
      id: `ex_${prefix}_${i + 1}`,
      name: `Exercício ${prefix} ${i + 1}`,
      type: 'strength',
      sets: 3,
      reps: '8-12',
      durationUnit: 's',
      rest: 90,
      notes: ''
    }));

  return {
    id: LEGACY_DEFAULT_PLAN_ID,
    name: 'Upper/Lower 6x (Padrão)',
    updatedAt: '2026-12-01T10:00:00.000Z',
    workouts: [
      { id: 'w_upper_a', name: 'Upper A (força)', days: [1], notes: '', exercises: mkEx('ua', 6) },
      { id: 'w_lower_a', name: 'Lower A (força)', days: [2], notes: '', exercises: mkEx('la', 6) },
      { id: 'w_upper_b', name: 'Upper B (hipertrofia)', days: [3], notes: '', exercises: mkEx('ub', 6) },
      { id: 'w_lower_b', name: 'Lower B (hipertrofia)', days: [4], notes: '', exercises: mkEx('lb', 6) },
      { id: 'w_upper_c', name: 'Upper C', days: [5], notes: '', exercises: mkEx('uc', 5) },
      { id: 'w_lower_c', name: 'Lower C', days: [6], notes: '', exercises: mkEx('lc', 5) }
    ]
  };
}

test('migração v1 -> v2 substitui ficha legada Upper/Lower não editada pela PPL + Upper/Lower 5x preservando sessões', () => {
  const legacyState = {
    version: 1,
    activePlanId: LEGACY_DEFAULT_PLAN_ID,
    plans: [makeUntouchedLegacyPlan()],
    exerciseLibrary: [],
    sessions: [
      {
        id: 'sess_old_1',
        workoutId: 'w_upper_a',
        workoutName: 'Upper A (força)',
        startedAt: '2026-12-20T10:00:00.000Z',
        finishedAt: '2026-12-20T11:00:00.000Z',
        unit: 'kg',
        exercises: []
      }
    ],
    activeSession: null,
    settings: { unit: 'kg', weightStep: 2.5, defaultRest: 90 }
  };

  const migrated = normalizeState(legacyState);
  assert.equal(migrated.version, STATE_SCHEMA_VERSION);
  assert.equal(migrated.activePlanId, DEFAULT_PLAN_ID);
  assert.equal(migrated.plans.length, 1);
  assert.equal(migrated.plans[0].id, DEFAULT_PLAN_ID);
  assert.equal(migrated.plans[0].name, DEFAULT_PLAN_NAME);
  assert.equal(migrated.plans[0].workouts.length, 5);
  assert.ok(migrated.plans[0].restDays?.[4]);
  assert.ok(migrated.plans[0].restDays?.[0]);
  assert.equal(migrated.sessions.length, 1);
  assert.equal(migrated.sessions[0].id, 'sess_old_1');
});

test('migração v1 -> v2 preserva ficha customizada existente e ativa PPL + Upper/Lower 5x', () => {
  const customPlan = makeUntouchedLegacyPlan();
  customPlan.name = 'Minha Ficha Custom';
  const legacyState = {
    version: 1,
    activePlanId: customPlan.id,
    plans: [customPlan],
    exerciseLibrary: [],
    sessions: [],
    activeSession: { id: 'act_1', workoutName: 'Upper A', exercises: [] }
  };

  const migrated = normalizeState(legacyState);
  assert.equal(migrated.version, STATE_SCHEMA_VERSION);
  assert.equal(migrated.activePlanId, DEFAULT_PLAN_ID);
  assert.equal(migrated.plans.length, 2);
  assert.equal(migrated.plans[0].id, DEFAULT_PLAN_ID);
  assert.equal(migrated.plans[1].name, 'Minha Ficha Custom');
  assert.equal(migrated.activeSession.id, 'act_1');
});

test('migração v1 -> v2 não duplica ficha se usuário já tiver PPL + Upper/Lower 5x e respeita escolhas em v2', () => {
  const v1WithNewPlan = createDefaultState();
  v1WithNewPlan.version = 1;
  delete v1WithNewPlan.plans[0].restDays;
  v1WithNewPlan.plans[0].workouts[0].notes = 'Nota custom do usuário';

  const upgraded = normalizeState(v1WithNewPlan);
  assert.equal(upgraded.version, STATE_SCHEMA_VERSION);
  assert.equal(upgraded.plans.length, 1);
  assert.equal(upgraded.plans[0].workouts[0].notes, 'Nota custom do usuário');
  assert.ok(upgraded.plans[0].restDays?.[4]);

  // Após v2, se usuário trocar de ficha ou remover a padrão, normalizeState respeita
  const customOnlyV2 = {
    version: STATE_SCHEMA_VERSION,
    activePlanId: 'plan_custom',
    plans: [{ id: 'plan_custom', name: 'Personalizada', updatedAt: '2026-12-30T00:00:00.000Z', workouts: [] }],
    sessions: []
  };
  const kept = normalizeState(customOnlyV2);
  assert.equal(kept.plans.length, 1);
  assert.equal(kept.activePlanId, 'plan_custom');
});

test('store.init() migra estado v1 salvo, salva snapshot before_migration e persiste v2', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };

  await storage.clearAll({ keepSnapshots: false });
  storage.save({
    version: 1,
    activePlanId: LEGACY_DEFAULT_PLAN_ID,
    plans: [makeUntouchedLegacyPlan()],
    sessions: []
  });

  await store.init();
  assert.equal(store.state.version, STATE_SCHEMA_VERSION);
  assert.equal(store.state.activePlanId, DEFAULT_PLAN_ID);
  assert.equal(store.getWorkouts().length, 5);

  const persisted = await storage.load();
  assert.equal(persisted.version, STATE_SCHEMA_VERSION);
  assert.equal(persisted.activePlanId, DEFAULT_PLAN_ID);

  const snaps = await storage.listSnapshots();
  assert.ok(snaps.some((s) => s.reason === 'before_migration'));
});
