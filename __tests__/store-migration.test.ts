import { createDefaultState, DEFAULT_PLAN_ID, LEGACY_DEFAULT_PLAN_ID } from '@/core/default-data';
import { normalizeState, store } from '@/core/store';
import { setStorageAdapter, storage } from '@/core/storage';

function createMemoryAdapter() {
  const map = new Map<string, string>();
  return {
    map,
    async getItem(k: string) { return map.get(k) ?? null; },
    async setItem(k: string, v: string) { map.set(k, v); },
    async removeItem(k: string) { map.delete(k); }
  };
}

test('normalizeState migra plano legado v1 preservando sessões e seta onboardingCompleted=true para veteranos', () => {
  const legacy = {
    version: 1,
    activePlanId: LEGACY_DEFAULT_PLAN_ID,
    plans: [{ id: 'custom_p1', name: 'Minha Ficha', updatedAt: '2026-01-01T00:00:00.000Z', workouts: [] }],
    sessions: [{
      id: 'sess_1',
      workoutId: null,
      workoutName: 'Push',
      startedAt: '2026-10-01T10:00:00.000Z',
      finishedAt: '2026-10-01T10:40:00.000Z',
      durationSeconds: 2400,
      unit: 'kg' as const,
      notes: '',
      exercises: [],
      totalVolume: 0,
      completedSets: 0,
      totalSets: 0,
      prCount: 0
    }]
  };

  const next = normalizeState(legacy);
  expect(next.version).toBe(2);
  expect(next.activePlanId).toBe(DEFAULT_PLAN_ID);
  expect(next.plans.some((p) => p.id === 'custom_p1')).toBe(true);
  expect(next.sessions).toHaveLength(1);
  expect(next.settings.onboardingCompleted).toBe(true);
});

test('normalizeState mantém onboardingCompleted=false para novo usuário sem sessões', () => {
  const fresh = createDefaultState();
  const next = normalizeState(fresh);
  expect(next.settings.onboardingCompleted).toBe(false);
});

test('store.init() salva snapshot before_migration ao migrar estado v1', async () => {
  const mem = createMemoryAdapter();
  setStorageAdapter(mem);
  await storage.setRawItem('@sisifo/v2_legacy_migrated', '1');
  await storage.setRawItem('@sisifo/state_v1', JSON.stringify({
    version: 1,
    activePlanId: 'custom_p1',
    plans: [{ id: 'custom_p1', name: 'Custom', updatedAt: '2026-01-01T00:00:00.000Z', workouts: [] }],
    sessions: []
  }));

  await store.init();
  expect(store.state.version).toBe(2);
  const snaps = await storage.listSnapshots();
  expect(snaps.some((s) => s.reason === 'before_migration')).toBe(true);
});
