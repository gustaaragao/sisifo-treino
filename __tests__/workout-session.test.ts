import { createDefaultState } from '@/core/default-data';
import { store } from '@/core/store';
import { setStorageAdapter } from '@/core/storage';
import {
  addExerciseToActiveSession,
  applyProgressionSuggestion,
  commitFinishedSession,
  hasActiveSessionStructureChanged,
  removeExerciseFromActiveSession,
  setExerciseSetRir,
  startEmptySession,
  startSessionNow
} from '@/services/workout-session';

beforeEach(() => {
  const map = new Map<string, string>();
  setStorageAdapter({
    async getItem(k) { return map.get(k) ?? null; },
    async setItem(k, v) { map.set(k, v); },
    async removeItem(k) { map.delete(k); }
  });
  store.state = createDefaultState();
});

test('treino livre permite adicionar, configurar RIR, remover e finalizar sessão', () => {
  startEmptySession('Treino Express');
  addExerciseToActiveSession({ name: 'Supino reto', type: 'strength', sets: 2, reps: '8-10', rest: 90 });
  expect(store.state.activeSession?.exercises).toHaveLength(1);

  expect(setExerciseSetRir(0, 0, 2)).toBe(true);
  expect(store.state.activeSession?.exercises[0].sets[0].rir).toBe(2);

  expect(applyProgressionSuggestion(0, { weight: 80, reps: 10 })).toBe(2);
  expect(store.state.activeSession?.exercises[0].sets[0].weight).toBe(80);

  expect(removeExerciseFromActiveSession(0)).toBe(true);
  expect(store.state.activeSession?.exercises).toHaveLength(0);

  const saved = commitFinishedSession();
  expect(saved).not.toBeNull();
  expect(store.state.activeSession).toBeNull();
  expect(store.state.sessions).toHaveLength(1);
});

test('hasActiveSessionStructureChanged detecta alterações e syncPlan atualiza ficha original', () => {
  const workout = store.getWorkouts()[0];
  startSessionNow(workout);
  expect(hasActiveSessionStructureChanged()).toBe(false);

  addExerciseToActiveSession({ name: 'Crucifixo', type: 'strength', sets: 3, reps: '12', rest: 60 });
  expect(hasActiveSessionStructureChanged()).toBe(true);

  commitFinishedSession({ syncPlan: true });
  expect(store.getWorkouts()[0].exercises.some((e) => e.name === 'Crucifixo')).toBe(true);
});
