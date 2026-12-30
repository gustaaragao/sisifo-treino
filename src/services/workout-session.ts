import { TABS } from '@/core/constants';
import { storage } from '@/core/storage';
import { store } from '@/core/store';
import { restTimer } from '@/services/rest-timer';
import type {
  AppSettings,
  DurationUnit,
  ExerciseTemplate,
  SessionExercise,
  SessionSet,
  SetType,
  WeightUnit,
  Workout,
  WorkoutSession
} from '@/types/models';
import { roundClean } from '@/utils/format';
import { uid } from '@/utils/id';
import {
  computeSessionStats,
  convertWeight,
  evaluateSetPR,
  generateWarmupSets,
  getDefaultTargetNumber,
  getLastExerciseHistory,
  isWarmupSet,
  normalizeSetType
} from '@/utils/workout-math';

interface StopwatchState {
  running: boolean;
  startedAt: number;
  baseSeconds: number;
}

const exerciseStopwatches = new Map<string, StopwatchState>();

export function isStopwatchRunning(exIdx: number, setIdx: number): boolean {
  return Boolean(exerciseStopwatches.get(`${exIdx}_${setIdx}`)?.running);
}

export function getRunningStopwatches(): Map<string, StopwatchState> {
  return exerciseStopwatches;
}

export function clearStopwatches(): void {
  exerciseStopwatches.clear();
}

export function toggleExerciseStopwatch(exIdx: number, setIdx: number): boolean {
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

export interface ExerciseTemplateLike {
  id?: string;
  catalogId?: string;
  name: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  equipment?: string;
  type?: 'strength' | 'timed';
  sets?: number;
  reps?: string;
  durationUnit?: DurationUnit;
  rest?: number;
  defaultRest?: number;
  notes?: string;
}

export function createSessionExerciseFromTemplate(
  ex: ExerciseTemplateLike,
  {
    sessions = store.state.sessions,
    settings = store.state.settings,
    unit = settings.unit
  }: {
    sessions?: readonly WorkoutSession[];
    settings?: AppSettings;
    unit?: WeightUnit;
  } = {}
): SessionExercise {
  const last = getLastExerciseHistory(sessions, ex.name);
  const targetSets = Math.max(1, Number(ex.sets) || (ex.type === 'timed' ? 1 : 3));
  const defaultReps = getDefaultTargetNumber(ex.reps, 10);
  const defaultDur = getDefaultTargetNumber(ex.reps, ex.durationUnit === 'min' ? 25 : 45);
  const durUnit: DurationUnit = ex.durationUnit === 'min' ? 'min' : 's';

  const sets: SessionSet[] = [];
  for (let i = 0; i < targetSets; i++) {
    const prevSet = last && last.completedSets[i]
      ? last.completedSets[i]
      : (last && last.completedSets[last.completedSets.length - 1]) || null;

    if (ex.type === 'timed') {
      sets.push({
        id: uid('set'),
        setType: 'normal',
        weight: 0,
        reps: 0,
        duration: prevSet ? Number(prevSet.duration) || defaultDur : defaultDur,
        rir: null,
        completed: false,
        prWeight: false,
        prReps: false,
        prDuration: false
      });
    } else {
      const prevWeight = prevSet && last ? convertWeight(prevSet.weight, last.unit, unit) : 0;
      const prevReps = prevSet ? Number(prevSet.reps) || defaultReps : defaultReps;
      sets.push({
        id: uid('set'),
        setType: 'normal',
        weight: prevWeight,
        reps: prevReps,
        duration: 0,
        rir: null,
        completed: false,
        prWeight: false,
        prReps: false,
        prDuration: false
      });
    }
  }

  const sessionEx: SessionExercise = {
    exerciseId: ex.id || uid('ex'),
    name: ex.name,
    type: ex.type === 'timed' ? 'timed' : 'strength',
    durationUnit: durUnit,
    repsTarget: ex.reps || (ex.type === 'timed' ? (durUnit === 'min' ? '20-30 min' : '30-60 s') : '8-12'),
    rest: Number(ex.rest ?? ex.defaultRest) || settings.defaultRest || 90,
    notes: ex.notes || '',
    sets
  };
  if (ex.catalogId) sessionEx.catalogId = ex.catalogId;
  if (ex.primaryMuscle) sessionEx.primaryMuscle = ex.primaryMuscle;
  if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
    sessionEx.secondaryMuscles = [...ex.secondaryMuscles];
  }
  if (ex.equipment) sessionEx.equipment = ex.equipment;
  return sessionEx;
}

export function buildActiveSessionFromWorkout(workout: Workout) {
  const { sessions, settings } = store.state;
  const unit = settings.unit;
  const exercises = (workout.exercises || []).map((ex) =>
    createSessionExerciseFromTemplate(ex, { sessions, settings, unit })
  );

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

export function startEmptySession(name = 'Treino livre') {
  const { settings } = store.state;
  store.state.activeSession = {
    id: uid('sess'),
    workoutId: null,
    workoutName: (name || 'Treino livre').trim() || 'Treino livre',
    startedAt: new Date().toISOString(),
    unit: settings.unit,
    notes: '',
    expandedIndex: -1,
    exercises: []
  };
  clearStopwatches();
  store.ui.tab = TABS.WORKOUT;
  store.persist({ render: true, reason: 'session-start' });
  return store.state.activeSession;
}

export function startSessionNow(workout: Workout): void {
  store.state.activeSession = buildActiveSessionFromWorkout(workout);
  clearStopwatches();
  store.ui.tab = TABS.WORKOUT;
  store.persist({ render: true, reason: 'session-start' });
}

export function addExerciseToActiveSession(item: ExerciseTemplateLike): SessionExercise | null {
  const sess = store.state.activeSession;
  if (!sess || !item?.name) return null;
  const sessionEx = createSessionExerciseFromTemplate(item, {
    sessions: store.state.sessions,
    settings: store.state.settings,
    unit: sess.unit
  });
  sess.exercises.push(sessionEx);
  sess.expandedIndex = sess.exercises.length - 1;
  store.registerExerciseInLibrary(sessionEx);
  store.persist({ render: true });
  return sessionEx;
}

export function replaceExerciseInActiveSession(exIdx: number, item: ExerciseTemplateLike): SessionExercise | null {
  const sess = store.state.activeSession;
  const existing = sess?.exercises?.[exIdx];
  if (!sess || !existing || !item?.name) return null;

  const workingCount = Math.max(1, existing.sets.filter((s) => !isWarmupSet(s)).length);
  const sameType = (item.type === 'timed') === (existing.type === 'timed');
  const replacement = createSessionExerciseFromTemplate({
    ...item,
    sets: workingCount,
    reps: item.reps || (sameType ? existing.repsTarget : ''),
    rest: item.rest ?? item.defaultRest ?? existing.rest
  }, {
    sessions: store.state.sessions,
    settings: store.state.settings,
    unit: sess.unit
  });

  sess.exercises[exIdx] = replacement;
  sess.expandedIndex = exIdx;
  store.registerExerciseInLibrary(replacement);
  store.persist({ render: true });
  return replacement;
}

export function removeExerciseFromActiveSession(exIdx: number): boolean {
  const sess = store.state.activeSession;
  if (!sess || !sess.exercises?.[exIdx]) return false;
  sess.exercises.splice(exIdx, 1);
  if (sess.expandedIndex >= sess.exercises.length) {
    sess.expandedIndex = sess.exercises.length - 1;
  } else if (sess.expandedIndex === exIdx) {
    sess.expandedIndex = Math.min(exIdx, sess.exercises.length - 1);
  }
  store.persist({ render: true });
  return true;
}

export function moveExerciseInActiveSession(exIdx: number, delta: number): boolean {
  const sess = store.state.activeSession;
  if (!sess) return false;
  const targetIdx = exIdx + delta;
  if (targetIdx < 0 || targetIdx >= sess.exercises.length) return false;
  const [moved] = sess.exercises.splice(exIdx, 1);
  sess.exercises.splice(targetIdx, 0, moved);
  if (sess.expandedIndex === exIdx) sess.expandedIndex = targetIdx;
  else if (sess.expandedIndex === targetIdx) sess.expandedIndex = exIdx;
  store.persist({ render: true });
  return true;
}

export function applyWeightToExerciseSets(
  exIdx: number,
  weight: number,
  { applyAll = false }: { applyAll?: boolean } = {}
): number {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex || ex.type === 'timed') return 0;
  const cleanWeight = Math.max(0, roundClean(Number(weight) || 0));
  let updated = 0;

  for (const st of ex.sets) {
    if (st.completed || isWarmupSet(st)) continue;
    st.weight = cleanWeight;
    const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id, store.state.settings.oneRepMaxFormula);
    Object.assign(st, pr);
    updated += 1;
    if (!applyAll) break;
  }

  if (updated > 0) store.persist({ render: true });
  return updated;
}

export function hasActiveSessionStructureChanged(): boolean {
  const sess = store.state.activeSession;
  if (!sess?.workoutId) return false;
  const workout = store.getWorkouts().find((w) => w.id === sess.workoutId);
  if (!workout) return false;
  const tpl = workout.exercises || [];
  const cur = sess.exercises || [];
  if (tpl.length !== cur.length) return true;
  return tpl.some((ex, idx) => {
    const curEx = cur[idx];
    if (!curEx) return true;
    const curWorkingSets = Math.max(1, curEx.sets.filter((s) => !isWarmupSet(s)).length);
    return (ex.name || '').trim().toLowerCase() !== (curEx.name || '').trim().toLowerCase()
      || Number(ex.sets || 1) !== curWorkingSets;
  });
}

export function syncActiveSessionToPlan(): boolean {
  const sess = store.state.activeSession;
  if (!sess?.workoutId) return false;
  const plan = store.getActivePlan();
  const workout = plan?.workouts?.find((w) => w.id === sess.workoutId);
  if (!workout) return false;

  workout.exercises = (sess.exercises || []).map((ex): ExerciseTemplate => {
    const workingCount = Math.max(1, (ex.sets || []).filter((s) => !isWarmupSet(s)).length);
    const entry: ExerciseTemplate = {
      id: ex.exerciseId || uid('ex'),
      name: ex.name,
      type: ex.type === 'timed' ? 'timed' : 'strength',
      sets: workingCount,
      reps: ex.repsTarget || '8-12',
      durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
      rest: Number(ex.rest) || store.state.settings.defaultRest || 90,
      notes: ex.notes || ''
    };
    if (ex.catalogId) entry.catalogId = ex.catalogId;
    if (ex.primaryMuscle) entry.primaryMuscle = ex.primaryMuscle;
    if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
      entry.secondaryMuscles = [...ex.secondaryMuscles];
    }
    if (ex.equipment) entry.equipment = ex.equipment;
    return entry;
  });
  plan.updatedAt = new Date().toISOString();
  return true;
}

export function updateSetField(
  exIdx: number,
  setIdx: number,
  field: 'weight' | 'reps' | 'duration',
  rawValue: number | string
) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return null;

  st[field] = Math.max(0, roundClean(Number(rawValue) || 0));
  const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id, store.state.settings.oneRepMaxFormula);
  Object.assign(st, pr);
  store.persist({ render: true, reason: 'set-edit' });
  return { ex, set: st, session: sess };
}

export function stepSetField(
  exIdx: number,
  setIdx: number,
  field: 'weight' | 'reps' | 'duration',
  delta: number
) {
  const st = store.state.activeSession?.exercises?.[exIdx]?.sets?.[setIdx];
  if (!st) return null;
  const next = Math.max(0, roundClean((Number(st[field]) || 0) + Number(delta)));
  return updateSetField(exIdx, setIdx, field, next);
}

export function toggleSetCompleted(exIdx: number, setIdx: number) {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return null;

  st.completed = !st.completed;

  const swKey = `${exIdx}_${setIdx}`;
  const sw = exerciseStopwatches.get(swKey);
  if (sw?.running) sw.running = false;

  const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id, store.state.settings.oneRepMaxFormula);
  Object.assign(st, pr);

  let restSkipped: string | null = null;
  if (st.completed && ex.rest > 0) {
    const type = normalizeSetType(st.setType);
    if (type === 'dropset') {
      restSkipped = 'dropset';
    } else if (type === 'warmup') {
      const warmupRest = Math.min(ex.rest, 45);
      if (warmupRest > 0) restTimer.start(warmupRest, `Aquecimento · ${ex.name}`);
    } else {
      restTimer.start(ex.rest, `Descanso · ${ex.name}`);
    }
  }

  store.persist({ render: true });
  return {
    completed: st.completed,
    gotPR: Boolean(st.prWeight || st.prReps || st.prDuration || st.pr1RM),
    restSkipped
  };
}

export function setExerciseSetType(exIdx: number, setIdx: number, nextType: SetType): SetType | null {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  const st = ex?.sets?.[setIdx];
  if (!ex || !st) return null;

  st.setType = normalizeSetType(nextType);
  if (st.setType === 'warmup') st.rir = null;
  const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id, store.state.settings.oneRepMaxFormula);
  Object.assign(st, pr);
  store.persist({ render: true });
  return st.setType;
}

export function setExerciseSetRir(exIdx: number, setIdx: number, rirValue: number | string | null): boolean {
  const st = store.state.activeSession?.exercises?.[exIdx]?.sets?.[setIdx];
  if (!st) return false;
  st.rir = rirValue === null || rirValue === undefined || rirValue === ''
    ? null
    : Math.max(0, Math.min(5, roundClean(Number(rirValue))));
  store.persist({ render: true });
  return true;
}

export function applyProgressionSuggestion(
  exIdx: number,
  { weight, reps }: { weight?: number; reps?: number } = {}
): number {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex || ex.type === 'timed') return 0;

  let updated = 0;
  for (const st of ex.sets) {
    if (st.completed || isWarmupSet(st)) continue;
    if (weight !== undefined && weight !== null) {
      st.weight = Math.max(0, roundClean(Number(weight) || 0));
    }
    if (reps !== undefined && reps !== null && Number(reps) > 0) {
      st.reps = Math.max(1, Math.floor(Number(reps)));
    }
    const pr = evaluateSetPR(store.state.sessions, ex, st, sess.unit, sess.id, store.state.settings.oneRepMaxFormula);
    Object.assign(st, pr);
    updated += 1;
  }

  if (updated > 0) store.persist({ render: true });
  return updated;
}

export function insertWarmupSetsForExercise(exIdx: number): { added: number; reason?: string; workingWeight?: number } {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex || ex.type === 'timed') return { added: 0, reason: 'invalid' };

  const firstWorking = ex.sets.find((s) => !isWarmupSet(s) && (Number(s.weight) || 0) > 0);
  if (!firstWorking) return { added: 0, reason: 'no-weight' };

  const step = store.state.settings.weightStep || 2.5;
  const generated = generateWarmupSets(firstWorking.weight, { weightStep: step, unit: sess.unit });
  if (!generated.length) return { added: 0, reason: 'too-light' };

  const newSets: SessionSet[] = generated.map((item) => ({
    id: uid('set'),
    setType: 'warmup',
    weight: item.weight,
    reps: item.reps,
    duration: 0,
    completed: false,
    prWeight: false,
    prReps: false,
    prDuration: false
  }));

  const remaining = ex.sets.filter((s) => !(isWarmupSet(s) && !s.completed));
  ex.sets = [...newSets, ...remaining];
  store.persist({ render: true });
  return { added: newSets.length, workingWeight: firstWorking.weight };
}

export function copySetValuesToPending(exIdx: number, setIdx: number): number {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  const src = ex?.sets?.[setIdx];
  if (!ex || !src) return 0;

  let updated = 0;
  for (let i = setIdx + 1; i < ex.sets.length; i++) {
    const target = ex.sets[i];
    if (target.completed || isWarmupSet(target)) continue;
    if (ex.type === 'timed') {
      target.duration = src.duration;
    } else {
      target.weight = src.weight;
      target.reps = src.reps;
    }
    updated += 1;
  }
  if (updated > 0) store.persist({ render: true });
  return updated;
}

export function updateExerciseRest(
  exIdx: number,
  seconds: number,
  { saveToPlan = false }: { saveToPlan?: boolean } = {}
): boolean {
  const sess = store.state.activeSession;
  const ex = sess?.exercises?.[exIdx];
  if (!ex) return false;

  const clean = Math.max(0, Math.floor(Number(seconds) || 0));
  ex.rest = clean;

  if (saveToPlan && sess.workoutId) {
    const plan = store.getActivePlan();
    const workout = plan?.workouts?.find((w) => w.id === sess.workoutId);
    const tplEx = workout?.exercises?.find((e) =>
      (ex.exerciseId && e.id === ex.exerciseId)
      || (e.name || '').trim().toLowerCase() === (ex.name || '').trim().toLowerCase()
    );
    if (tplEx) {
      tplEx.rest = clean;
      plan.updatedAt = new Date().toISOString();
    }
  }

  store.persist({ render: true });
  return true;
}

export function addSetToExercise(exIdx: number): boolean {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex) return false;
  const workingSets = ex.sets.filter((s) => !isWarmupSet(s));
  const last = workingSets[workingSets.length - 1] || ex.sets[ex.sets.length - 1];
  ex.sets.push({
    id: uid('set'),
    setType: 'normal',
    weight: last ? last.weight : 0,
    reps: last ? last.reps : 10,
    duration: last ? last.duration : (ex.durationUnit === 'min' ? 20 : 45),
    rir: null,
    completed: false,
    prWeight: false,
    prReps: false,
    prDuration: false
  });
  store.persist({ render: true });
  return true;
}

export function removeSetFromExercise(exIdx: number, setIdx: number): boolean {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex || ex.sets.length <= 1) return false;
  ex.sets.splice(setIdx, 1);
  store.persist({ render: true });
  return true;
}

export function updateExerciseNote(exIdx: number, text: string): void {
  const ex = store.state.activeSession?.exercises?.[exIdx];
  if (!ex) return;
  ex.notes = text;
  store.persist({ render: false });
}

export function commitFinishedSession({ syncPlan = false }: { syncPlan?: boolean } = {}): WorkoutSession | null {
  const sess = store.state.activeSession;
  if (!sess) return null;

  if (syncPlan) {
    syncActiveSessionToPlan();
  }

  const finishedAt = new Date().toISOString();
  const durationSeconds = Math.max(
    1,
    Math.floor((new Date(finishedAt).getTime() - new Date(sess.startedAt).getTime()) / 1000)
  );
  const stats = computeSessionStats(sess, sess.unit);

  const saved: WorkoutSession = {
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
  void storage.saveSnapshot(store.state, {
    reason: 'workout_finish',
    label: `Após ${saved.workoutName}`
  }).catch(() => {});
  return saved;
}

export function discardActiveSession(): void {
  store.state.activeSession = null;
  clearStopwatches();
  restTimer.stop();
  store.ui.tab = TABS.HOME;
  store.persist({ render: true, reason: 'session-discard' });
}
