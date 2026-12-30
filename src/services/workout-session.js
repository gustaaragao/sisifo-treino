import { TABS } from '../core/constants.js';
import { storage } from '../core/storage.js';
import { store } from '../core/store.js';
import { roundClean } from '../utils/format.js';
import { uid } from '../utils/id.js';
import {
  computeSessionStats,
  convertWeight,
  evaluateSetPR,
  getDefaultTargetNumber,
  getLastExerciseHistory
} from '../utils/workout-math.js';
import { restTimer } from './rest-timer.js';

// Cronômetros locais para exercícios baseados em tempo (ex.: prancha)
const exerciseStopwatches = new Map();

export function isStopwatchRunning(exIdx, setIdx) {
  return Boolean(exerciseStopwatches.get(`${exIdx}_${setIdx}`)?.running);
}

export function getRunningStopwatches() {
  return exerciseStopwatches;
}

export function clearStopwatches() {
  exerciseStopwatches.clear();
}

export function toggleExerciseStopwatch(exIdx, setIdx) {
  const key = `${exIdx}_${setIdx}`;
  const current = exerciseStopwatches.get(key);
  if (current?.running) {
    current.running = false;
    store.persist({ render: true });
    return false;
  }
  exerciseStopwatches.set(key, {
    running: true,
    startedAt: Date.now(),
    baseSeconds: 0
  });
  store.notify('stopwatch');
  return true;
}

export function buildActiveSessionFromWorkout(workout) {
  const { sessions, settings } = store.state;
  const unit = settings.unit;

  const exercises = (workout.exercises || []).map((ex) => {
    const last = getLastExerciseHistory(sessions, ex.name);
    const targetSets = Math.max(1, Number(ex.sets) || 1);
    const defaultReps = getDefaultTargetNumber(ex.reps, 10);
    const defaultDur = getDefaultTargetNumber(ex.reps, ex.durationUnit === 'min' ? 25 : 45);

    const sets = [];
    for (let i = 0; i < targetSets; i++) {
      const prevSet = last && last.completedSets[i]
        ? last.completedSets[i]
        : (last && last.completedSets[last.completedSets.length - 1]) || null;

      if (ex.type === 'timed') {
        sets.push({
          id: uid('set'),
          weight: 0,
          reps: 0,
          duration: prevSet ? Number(prevSet.duration) || defaultDur : defaultDur,
          completed: false,
          prWeight: false,
          prReps: false,
          prDuration: false
        });
      } else {
        const prevWeight = prevSet ? convertWeight(prevSet.weight, last.unit, unit) : 0;
        const prevReps = prevSet ? Number(prevSet.reps) || defaultReps : defaultReps;
        sets.push({
          id: uid('set'),
          weight: prevWeight,
          reps: prevReps,
          duration: 0,
          completed: false,
          prWeight: false,
          prReps: false,
          prDuration: false
        });
      }
    }

    const sessionEx = {
      exerciseId: ex.id,
      name: ex.name,
      type: ex.type === 'timed' ? 'timed' : 'strength',
      durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
      repsTarget: ex.reps || '',
      rest: Number(ex.rest) || settings.defaultRest || 90,
      notes: ex.notes || '',
      sets
    };
    if (ex.catalogId) sessionEx.catalogId = ex.catalogId;
    if (ex.primaryMuscle) sessionEx.primaryMuscle = ex.primaryMuscle;
    if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
      sessionEx.secondaryMuscles = ex.secondaryMuscles;
    }
    if (ex.equipment) sessionEx.equipment = ex.equipment;
    return sessionEx;
  });

  return {
    id: uid('sess'),
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: new Date().toISOString(),
    unit,
    notes: '',
    expandedIndex: 0,
    exercises
  };
}

export function startSessionNow(workout) {
  store.state.activeSession = buildActiveSessionFromWorkout(workout);
  clearStopwatches();
  store.ui.tab = TABS.WORKOUT;
  store.persist({ render: true, reason: 'session-start' });
}

export function updateSetField(exIdx, setIdx, field, rawValue) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return null;

  st[field] = Math.max(0, roundClean(Number(rawValue) || 0));
  const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id);
  Object.assign(st, pr);
  store.persist({ render: false });
  return { ex, set: st, session: sess };
}

export function stepSetField(exIdx, setIdx, field, delta) {
  const sess = store.state.activeSession;
  const st = sess?.exercises?.[exIdx]?.sets?.[setIdx];
  if (!st) return null;
  const next = Math.max(0, roundClean((Number(st[field]) || 0) + Number(delta)));
  return updateSetField(exIdx, setIdx, field, next);
}

export function toggleSetCompleted(exIdx, setIdx) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return null;

  st.completed = !st.completed;

  const swKey = `${exIdx}_${setIdx}`;
  if (exerciseStopwatches.get(swKey)?.running) {
    exerciseStopwatches.get(swKey).running = false;
  }

  const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id);
  Object.assign(st, pr);

  if (st.completed && ex.rest > 0) {
    restTimer.start(ex.rest, `Descanso · ${ex.name}`);
  }

  store.persist({ render: true });
  return {
    completed: st.completed,
    gotPR: Boolean(st.prWeight || st.prReps || st.prDuration)
  };
}

export function addSetToExercise(exIdx) {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex) return false;
  const last = ex.sets[ex.sets.length - 1];
  ex.sets.push({
    id: uid('set'),
    weight: last ? last.weight : 0,
    reps: last ? last.reps : 10,
    duration: last ? last.duration : (ex.durationUnit === 'min' ? 20 : 45),
    completed: false,
    prWeight: false,
    prReps: false,
    prDuration: false
  });
  store.persist({ render: true });
  return true;
}

export function removeSetFromExercise(exIdx, setIdx) {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex || ex.sets.length <= 1) return false;
  ex.sets.splice(setIdx, 1);
  store.persist({ render: true });
  return true;
}

export function updateExerciseNote(exIdx, text) {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex) return;
  ex.notes = text;
  store.persist({ render: false });
}

export function commitFinishedSession() {
  const sess = store.state.activeSession;
  if (!sess) return null;

  const finishedAt = new Date().toISOString();
  const durationSeconds = Math.max(
    1,
    Math.floor((new Date(finishedAt).getTime() - new Date(sess.startedAt).getTime()) / 1000)
  );
  const stats = computeSessionStats(sess, sess.unit);

  const saved = {
    id: sess.id,
    workoutId: sess.workoutId,
    workoutName: sess.workoutName,
    startedAt: sess.startedAt,
    finishedAt,
    durationSeconds,
    unit: sess.unit,
    totalVolume: stats.totalVolume,
    completedSets: stats.completedSets,
    totalSets: stats.totalSets,
    prCount: stats.prCount,
    notes: sess.notes || '',
    exercises: sess.exercises
  };

  store.state.sessions.unshift(saved);
  store.state.activeSession = null;
  clearStopwatches();
  restTimer.stop();
  store.ui.tab = TABS.HISTORY;
  store.persist({ render: true, reason: 'session-finish' });
  storage.saveSnapshot(store.state, {
    reason: 'workout_finish',
    label: `Após ${saved.workoutName}`
  }).catch(() => {});
  return saved;
}

export function discardActiveSession() {
  store.state.activeSession = null;
  clearStopwatches();
  restTimer.stop();
  store.ui.tab = TABS.HOME;
  store.persist({ render: true, reason: 'session-discard' });
}
