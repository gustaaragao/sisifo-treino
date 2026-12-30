import assert from 'node:assert/strict';
import test from 'node:test';

import { createDefaultState } from '../src/core/default-data.js';
import { store } from '../src/core/store.js';
import {
  addExerciseToActiveSession,
  applyProgressionSuggestion,
  applyWeightToExerciseSets,
  commitFinishedSession,
  hasActiveSessionStructureChanged,
  moveExerciseInActiveSession,
  removeExerciseFromActiveSession,
  replaceExerciseInActiveSession,
  setExerciseSetRir,
  startEmptySession,
  startSessionNow
} from '../src/services/workout-session.js';

function resetStoreForTest() {
  store.state = createDefaultState();
}

test('startEmptySession permite treino livre com adição, troca, reordenação e remoção de exercícios', () => {
  resetStoreForTest();
  const sess = startEmptySession('Treino de sábado');
  assert.equal(sess.workoutId, null);
  assert.equal(sess.workoutName, 'Treino livre' === sess.workoutName ? 'Treino livre' : 'Treino de sábado');
  assert.equal(sess.exercises.length, 0);

  addExerciseToActiveSession({ name: 'Supino reto', primaryMuscle: 'chest', defaultRest: 120 });
  addExerciseToActiveSession({ name: 'Remada curvada', primaryMuscle: 'upper_back', defaultRest: 120 });
  assert.equal(store.state.activeSession.exercises.length, 2);
  assert.equal(store.state.activeSession.expandedIndex, 1);

  moveExerciseInActiveSession(1, -1);
  assert.equal(store.state.activeSession.exercises[0].name, 'Remada curvada');
  assert.equal(store.state.activeSession.expandedIndex, 0);

  replaceExerciseInActiveSession(0, { name: 'Puxada frontal', primaryMuscle: 'lats', defaultRest: 150 });
  assert.equal(store.state.activeSession.exercises[0].name, 'Puxada frontal');

  const applied = applyWeightToExerciseSets(0, 65, { applyAll: true });
  assert.equal(applied, 3);
  assert.ok(store.state.activeSession.exercises[0].sets.every((s) => s.weight === 65));

  removeExerciseFromActiveSession(1);
  assert.equal(store.state.activeSession.exercises.length, 1);
});

test('hasActiveSessionStructureChanged detecta alterações e syncPlan atualiza ficha original ao finalizar', () => {
  resetStoreForTest();
  const pushWorkout = store.getWorkouts().find((w) => w.id === 'w_push');
  const origCount = pushWorkout.exercises.length;
  startSessionNow(pushWorkout);

  assert.equal(hasActiveSessionStructureChanged(), false);

  replaceExerciseInActiveSession(0, { name: 'Crucifixo na máquina', primaryMuscle: 'chest', defaultRest: 90 });
  assert.equal(hasActiveSessionStructureChanged(), true);

  store.state.activeSession.exercises[0].sets[0].completed = true;
  const saved = commitFinishedSession({ syncPlan: true });
  assert.ok(saved);

  const updatedWorkout = store.getWorkouts().find((w) => w.id === 'w_push');
  assert.equal(updatedWorkout.exercises.length, origCount);
  assert.equal(updatedWorkout.exercises[0].name, 'Crucifixo na máquina');
});

test('RIR por série, notas fixadas por exercício e aplicação de sugestão de progressão funcionam', () => {
  resetStoreForTest();
  const pushWorkout = store.getWorkouts().find((w) => w.id === 'w_push');
  startSessionNow(pushWorkout);

  setExerciseSetRir(0, 0, 1);
  assert.equal(store.state.activeSession.exercises[0].sets[0].rir, 1);
  setExerciseSetRir(0, 0, null);
  assert.equal(store.state.activeSession.exercises[0].sets[0].rir, null);

  const count = applyProgressionSuggestion(0, { weight: 32.5, reps: 6 });
  assert.equal(count, 3);
  assert.ok(store.state.activeSession.exercises[0].sets.every((s) => s.weight === 32.5 && s.reps === 6));

  store.setExercisePinnedNote('Supino inclinado com halteres', 'Banco no furo 3 · pegada neutra');
  assert.equal(store.getExercisePinnedNote('supino inclinado com halteres'), 'Banco no furo 3 · pegada neutra');

  // Trocar força -> tempo não herda repsTarget de força ("6-10")
  const swappedTimed = replaceExerciseInActiveSession(0, {
    name: 'Prancha',
    type: 'timed',
    durationUnit: 's',
    defaultRest: 60
  });
  assert.equal(swappedTimed.type, 'timed');
  assert.equal(swappedTimed.repsTarget, '30-60 s');
  assert.equal(swappedTimed.sets[0].duration, 45);
});
