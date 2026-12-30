import { KG_TO_LB } from '@/core/constants';
import type {
  BodyMetricEntry,
  DurationUnit,
  EffortScale,
  OneRepMaxFormula,
  SessionExercise,
  SessionSet,
  SetType,
  WeightUnit,
  Workout,
  WorkoutSession
} from '@/types/models';
import {
  formatDateShort,
  formatExerciseDuration,
  formatNumber,
  roundClean,
  roundToHalf
} from '@/utils/format';

export function convertWeight(value: number | string | null | undefined, fromUnit: WeightUnit, toUnit: WeightUnit): number {
  const num = Number(value) || 0;
  if (!num || fromUnit === toUnit) return roundClean(num);
  if (fromUnit === 'kg' && toUnit === 'lb') return roundToHalf(num * KG_TO_LB);
  if (fromUnit === 'lb' && toUnit === 'kg') return roundToHalf(num / KG_TO_LB);
  return roundClean(num);
}

export function durationToSeconds(val: number | string | null | undefined, unit: DurationUnit = 's'): number {
  const num = Number(val) || 0;
  return unit === 'min' ? num * 60 : num;
}

export function estimateOneRepMax(weight: number, reps: number, formula: OneRepMaxFormula = 'epley'): number {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return roundClean(w);
  const cappedR = Math.min(r, 30);
  if (formula === 'brzycki') {
    const denom = Math.max(1, 37 - Math.min(cappedR, 35));
    return roundClean((w * 36) / denom);
  }
  return roundClean(w * (1 + cappedR / 30));
}

export function getDefaultTargetNumber(repsStr: string | null | undefined, fallback = 10): number {
  const match = String(repsStr || '').match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

export function parseRepsTargetRange(repsStr: string | null | undefined): { min: number; max: number } | null {
  const str = String(repsStr || '').trim();
  const rangeMatch = str.match(/(\d+)\s*[-–aA]\s*(\d+)/);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a > 0 && b > 0) return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const singleMatch = str.match(/(\d+)/);
  if (singleMatch) {
    const n = Number(singleMatch[1]);
    if (n > 0) return { min: n, max: n };
  }
  return null;
}

export function formatEffortLabel(rir: number | string | null | undefined, scale: EffortScale = 'rir'): string {
  if (scale === 'off' || rir === null || rir === undefined || rir === '') return '';
  const num = Number(rir);
  if (!Number.isFinite(num) || num < 0) return '';
  if (scale === 'rpe') {
    const rpe = Math.max(5, Math.min(10, roundClean(10 - num)));
    return `RPE ${formatNumber(rpe, 1)}`;
  }
  return num >= 4 ? 'RIR 4+' : `RIR ${formatNumber(num, 1)}`;
}

export function isWarmupSet(setObj: Partial<SessionSet> | null | undefined): boolean {
  return setObj?.setType === 'warmup';
}

export function normalizeSetType(value: string | null | undefined): SetType {
  if (value === 'warmup' || value === 'dropset' || value === 'failure') return value;
  return 'normal';
}

export interface ExerciseHistoryEntry {
  session: WorkoutSession;
  unit: WeightUnit;
  exercise: SessionExercise;
  completedSets: SessionSet[];
  allCompletedSets: SessionSet[];
}

export interface ProgressionTarget {
  action: 'increase_weight' | 'add_reps';
  suggestedWeight: number;
  suggestedReps: number;
  targetRange: { min: number; max: number } | null;
  message: string;
}

export function computeProgressionTarget(
  exercise: Partial<SessionExercise> & { reps?: string } | null | undefined,
  history: ExerciseHistoryEntry | null | undefined,
  { weightStep = 2.5, unit = 'kg' }: { weightStep?: number; unit?: WeightUnit } = {}
): ProgressionTarget | null {
  if (!exercise || exercise.type === 'timed' || !history || !history.completedSets?.length) {
    return null;
  }

  const workingSets = history.completedSets.filter((st) => !isWarmupSet(st));
  if (!workingSets.length) return null;

  const range = parseRepsTargetRange(exercise.repsTarget || exercise.reps);
  const converted = workingSets.map((st) => ({
    weight: convertWeight(st.weight, history.unit || 'kg', unit),
    reps: Number(st.reps) || 0,
    rir: st.rir !== undefined && st.rir !== null ? Number(st.rir) : null
  }));

  const maxWeight = Math.max(...converted.map((s) => s.weight));
  const step = Math.max(0.5, Number(weightStep) || 2.5);

  if (maxWeight <= 0) {
    const minReps = Math.min(...converted.map((s) => s.reps));
    return {
      action: 'add_reps',
      suggestedWeight: 0,
      suggestedReps: minReps + 1,
      targetRange: range,
      message: `Peso corporal · busque ${minReps + 1} reps (+1 rep)`
    };
  }

  const atTopWeight = converted.filter((s) => s.weight >= maxWeight - 0.01);
  const allHitCeiling = range ? atTopWeight.every((s) => s.reps >= range.max) : false;

  if (allHitCeiling && range) {
    const nextWeight = roundClean(maxWeight + step);
    return {
      action: 'increase_weight',
      suggestedWeight: nextWeight,
      suggestedReps: range.min,
      targetRange: range,
      message: `Topo (${range.max} reps) atingido · subir para ${formatNumber(nextWeight)} ${unit} × ${range.min}`
    };
  }

  const minRepsAtTop = Math.min(...atTopWeight.map((s) => s.reps));
  const nextReps = range ? Math.min(range.max, minRepsAtTop + 1) : minRepsAtTop + 1;
  return {
    action: 'add_reps',
    suggestedWeight: maxWeight,
    suggestedReps: nextReps,
    targetRange: range,
    message: `Manter ${formatNumber(maxWeight)} ${unit} · tentar ${nextReps} reps (+1 rep)`
  };
}

export function getWeekBounds(offsetWeeks = 0, referenceDate = new Date()): { start: Date; end: Date } {
  const day = referenceDate.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMonday + offsetWeeks * 7,
    0, 0, 0, 0
  );
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 6,
    23, 59, 59, 999
  );
  return { start, end };
}

export interface WarmupSuggestion {
  weight: number;
  reps: number;
  setType: 'warmup';
}

export function generateWarmupSets(
  workingWeight: number,
  { weightStep = 2.5, unit = 'kg' }: { weightStep?: number; unit?: WeightUnit } = {}
): WarmupSuggestion[] {
  const target = Number(workingWeight) || 0;
  if (target <= 0) return [];
  const step = Math.max(0.5, Number(weightStep) || 2.5);
  const roundToStep = (val: number) => Math.max(0, roundClean(Math.round(val / step) * step));

  const lightThreshold = unit === 'lb' ? 45 : 20;
  const midThreshold = unit === 'lb' ? 115 : 50;

  const template = target <= lightThreshold
    ? [{ pct: 0.5, reps: 10 }]
    : target <= midThreshold
      ? [{ pct: 0.5, reps: 8 }, { pct: 0.75, reps: 4 }]
      : [{ pct: 0.5, reps: 8 }, { pct: 0.7, reps: 5 }, { pct: 0.85, reps: 2 }];

  const seen = new Set<number>();
  const result: WarmupSuggestion[] = [];
  for (const item of template) {
    const w = roundToStep(target * item.pct);
    if (w >= target || seen.has(w)) continue;
    seen.add(w);
    result.push({ weight: w, reps: item.reps, setType: 'warmup' });
  }
  return result;
}

export interface PlateCalculationResult {
  targetWeight: number;
  barWeight: number;
  platesPerSide: { weight: number; count: number }[];
  flatPlates: number[];
  perSideAchieved: number;
  achievedTotal: number;
  remainderTotal: number;
  exact: boolean;
}

export function calculatePlatesPerSide(
  targetWeight: number,
  { barWeight = 20, unit = 'kg', availablePlates = null }: { barWeight?: number; unit?: WeightUnit; availablePlates?: number[] | null } = {}
): PlateCalculationResult {
  const target = Math.max(0, roundClean(Number(targetWeight) || 0));
  const bar = Math.max(0, roundClean(Number(barWeight) || 0));
  const defaultPlates = unit === 'lb'
    ? [45, 35, 25, 10, 5, 2.5]
    : [25, 20, 15, 10, 5, 2.5, 1.25];
  const plates = (Array.isArray(availablePlates) && availablePlates.length ? availablePlates : defaultPlates)
    .map((p) => Number(p))
    .filter((p) => p > 0)
    .sort((a, b) => b - a);

  if (target <= bar) {
    return {
      targetWeight: target,
      barWeight: bar,
      platesPerSide: [],
      flatPlates: [],
      perSideAchieved: 0,
      achievedTotal: bar,
      remainderTotal: roundClean(target - bar),
      exact: Math.abs(target - bar) < 0.01
    };
  }

  let remainingSideCents = Math.round(((target - bar) / 2) * 100);
  const platesPerSide: { weight: number; count: number }[] = [];
  const flatPlates: number[] = [];
  let achievedSideCents = 0;

  for (const plate of plates) {
    const plateCents = Math.round(plate * 100);
    if (plateCents <= 0 || remainingSideCents < plateCents) continue;
    const count = Math.floor(remainingSideCents / plateCents);
    if (count > 0) {
      platesPerSide.push({ weight: plate, count });
      const room = Math.max(0, 24 - flatPlates.length);
      const toPush = Math.min(count, room);
      for (let i = 0; i < toPush; i++) flatPlates.push(plate);
      remainingSideCents -= count * plateCents;
      achievedSideCents += count * plateCents;
    }
  }

  const perSideAchieved = roundClean(achievedSideCents / 100);
  const achievedTotal = roundClean(bar + perSideAchieved * 2);
  const remainderTotal = roundClean(target - achievedTotal);

  return {
    targetWeight: target,
    barWeight: bar,
    platesPerSide,
    flatPlates,
    perSideAchieved,
    achievedTotal,
    remainderTotal,
    exact: Math.abs(remainderTotal) < 0.01
  };
}

export function getLastExerciseHistory(
  sessions: readonly WorkoutSession[],
  exerciseName: string,
  excludeSessionId: string | null = null
): ExerciseHistoryEntry | null {
  const key = (exerciseName || '').trim().toLowerCase();
  if (!key) return null;

  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.finishedAt || b.startedAt).getTime() - new Date(a.finishedAt || a.startedAt).getTime());

  for (const sess of sorted) {
    const ex = (sess.exercises || []).find((e) => (e.name || '').trim().toLowerCase() === key);
    if (ex && ex.sets && ex.sets.some((st) => st.completed)) {
      const allCompleted = ex.sets.filter((st) => st.completed);
      const workingCompleted = allCompleted.filter((st) => !isWarmupSet(st));
      return {
        session: sess,
        unit: sess.unit || 'kg',
        exercise: ex,
        completedSets: workingCompleted.length > 0 ? workingCompleted : allCompleted,
        allCompletedSets: allCompleted
      };
    }
  }
  return null;
}

export function formatLastTimeSummaryText(
  history: ExerciseHistoryEntry | null | undefined,
  displayUnit: WeightUnit
): { label: string; values: string } {
  if (!history || !history.completedSets.length) {
    return { label: '', values: 'Primeira vez registrando este exercício.' };
  }
  const ex = history.exercise;
  const parts = history.completedSets.map((st) => {
    if (ex.type === 'timed') {
      return formatExerciseDuration(st.duration, ex.durationUnit);
    }
    const w = convertWeight(st.weight, history.unit, displayUnit);
    const repsNum = Math.max(0, Math.floor(Number(st.reps) || 0));
    if (w > 0) return `${formatNumber(w)} ${displayUnit} × ${repsNum}`;
    return `${repsNum} reps`;
  });
  return {
    label: `Última vez (${formatDateShort(history.session.finishedAt || history.session.startedAt)}):`,
    values: parts.join(', ')
  };
}

export interface HistoricalRecords {
  hasHistory: boolean;
  maxWeight: number;
  maxReps: number;
  max1RM: number;
  maxDurationSec: number;
  maxRepsByWeight: { weight: number; reps: number }[];
}

export function getHistoricalRecords(
  sessions: readonly WorkoutSession[],
  exerciseName: string,
  displayUnit: WeightUnit,
  excludeSessionId: string | null = null,
  formula: OneRepMaxFormula = 'epley'
): HistoricalRecords {
  const key = (exerciseName || '').trim().toLowerCase();
  let hasHistory = false;
  let maxWeight = 0;
  let maxReps = 0;
  let max1RM = 0;
  let maxDurationSec = 0;
  const maxRepsByWeight: { weight: number; reps: number }[] = [];

  for (const sess of sessions) {
    if (sess.id === excludeSessionId) continue;
    const sessUnit = sess.unit || 'kg';
    for (const ex of sess.exercises || []) {
      if ((ex.name || '').trim().toLowerCase() !== key) continue;
      for (const st of ex.sets || []) {
        if (!st.completed || isWarmupSet(st)) continue;
        hasHistory = true;
        if (ex.type === 'timed') {
          const sec = durationToSeconds(st.duration, ex.durationUnit);
          if (sec > maxDurationSec) maxDurationSec = sec;
        } else {
          const w = convertWeight(st.weight, sessUnit, displayUnit);
          const r = Number(st.reps) || 0;
          if (w > maxWeight) maxWeight = w;
          if (r > maxReps) maxReps = r;
          const est = estimateOneRepMax(w, r, formula);
          if (est > max1RM) max1RM = est;
          maxRepsByWeight.push({ weight: w, reps: r });
        }
      }
    }
  }

  return { hasHistory, maxWeight, maxReps, max1RM, maxDurationSec, maxRepsByWeight };
}

export interface SetPRFlags {
  prWeight: boolean;
  prReps: boolean;
  prDuration: boolean;
  pr1RM: boolean;
}

export function evaluateSetPR(
  sessions: readonly WorkoutSession[],
  exercise: Pick<SessionExercise, 'name' | 'type' | 'durationUnit'>,
  setObj: SessionSet,
  displayUnit: WeightUnit,
  excludeSessionId: string | null = null,
  formula: OneRepMaxFormula = 'epley'
): SetPRFlags {
  if (!setObj.completed || isWarmupSet(setObj)) {
    return { prWeight: false, prReps: false, prDuration: false, pr1RM: false };
  }

  const hist = getHistoricalRecords(sessions, exercise.name, displayUnit, excludeSessionId, formula);
  if (!hist.hasHistory) {
    return { prWeight: false, prReps: false, prDuration: false, pr1RM: false };
  }

  if (exercise.type === 'timed') {
    const sec = durationToSeconds(setObj.duration, exercise.durationUnit);
    return {
      prWeight: false,
      prReps: false,
      prDuration: sec > 0 && sec > hist.maxDurationSec,
      pr1RM: false
    };
  }

  const w = Number(setObj.weight) || 0;
  const r = Number(setObj.reps) || 0;
  const prWeight = w > 0 && r > 0 && w > hist.maxWeight;
  const est1RM = estimateOneRepMax(w, r, formula);
  const pr1RM = w > 0 && r > 0 && hist.max1RM > 0 && est1RM > hist.max1RM + 0.05;

  let prReps = false;
  if (r > 0) {
    if (w === 0) {
      prReps = r > hist.maxReps;
    } else {
      const sameOrHeavier = hist.maxRepsByWeight.filter((item) => item.weight >= w - 0.01);
      if (sameOrHeavier.length > 0) {
        const bestRepsAtWeight = Math.max(...sameOrHeavier.map((item) => item.reps));
        prReps = r > bestRepsAtWeight;
      } else if (r > hist.maxReps) {
        prReps = true;
      }
    }
  }

  return { prWeight, prReps, prDuration: false, pr1RM };
}

export interface SessionStats {
  totalVolume: number;
  completedSets: number;
  totalSets: number;
  warmupCompletedSets: number;
  warmupTotalSets: number;
  prCount: number;
}

export function computeSessionStats(
  session: { unit?: WeightUnit; exercises?: readonly Pick<SessionExercise, 'type' | 'sets'>[] },
  targetUnit: WeightUnit | null = null
): SessionStats {
  const sessUnit: WeightUnit = session.unit || 'kg';
  const outUnit: WeightUnit = targetUnit || sessUnit;
  let totalVolume = 0;
  let completedSets = 0;
  let totalSets = 0;
  let warmupCompletedSets = 0;
  let warmupTotalSets = 0;
  let prCount = 0;

  for (const ex of session.exercises || []) {
    for (const st of ex.sets || []) {
      if (isWarmupSet(st)) {
        warmupTotalSets += 1;
        if (st.completed) warmupCompletedSets += 1;
        continue;
      }
      totalSets += 1;
      if (st.completed) {
        completedSets += 1;
        if (ex.type !== 'timed') {
          const w = convertWeight(st.weight, sessUnit, outUnit);
          const r = Number(st.reps) || 0;
          totalVolume += w * r;
        }
        if (st.prWeight || st.prReps || st.prDuration || st.pr1RM) {
          prCount += 1;
        }
      }
    }
  }

  return {
    totalVolume: Math.round(totalVolume * 10) / 10,
    completedSets,
    totalSets,
    warmupCompletedSets,
    warmupTotalSets,
    prCount
  };
}

export interface WeeklySummary {
  start: Date;
  end: Date;
  plannedDays: Set<number>;
  doneDays: Set<number>;
  plannedCount: number;
  doneCount: number;
  totalVolume: number;
  sessions: WorkoutSession[];
}

export function computeWeeklySummary(
  sessions: readonly WorkoutSession[],
  workouts: readonly Workout[],
  displayUnit: WeightUnit,
  offsetWeeks = 0,
  referenceDate = new Date()
): WeeklySummary {
  const { start, end } = getWeekBounds(offsetWeeks, referenceDate);
  const plannedDays = new Set<number>();
  for (const w of workouts) {
    for (const d of w.days || []) plannedDays.add(d);
  }

  const weekSessions = sessions.filter((s) => {
    const dt = new Date(s.finishedAt || s.startedAt);
    return dt >= start && dt <= end;
  });

  const doneDays = new Set<number>();
  let totalVolume = 0;
  for (const s of weekSessions) {
    const dt = new Date(s.finishedAt || s.startedAt);
    doneDays.add(dt.getDay());
    totalVolume += computeSessionStats(s, displayUnit).totalVolume;
  }

  return {
    start,
    end,
    plannedDays,
    doneDays,
    plannedCount: plannedDays.size,
    doneCount: weekSessions.length,
    totalVolume: Math.round(totalVolume),
    sessions: weekSessions
  };
}

const FULL_BODY_DISTRIBUTED = ['chest', 'shoulders', 'lats', 'quadriceps', 'glutes', 'abdominals'];

export interface MuscleVolumeBand {
  key: 'low' | 'ideal' | 'high' | 'over' | 'info';
  label: string;
}

export function getMuscleVolumeBand(sets: number, period = 'week'): MuscleVolumeBand {
  const factor = period === '30d' ? 4 : 1;
  if (period === 'all') return { key: 'info', label: 'Acumulado' };
  const s = Number(sets) || 0;
  if (s < 6 * factor) return { key: 'low', label: 'Baixo' };
  if (s <= 14 * factor) return { key: 'ideal', label: 'Ideal' };
  if (s <= 20 * factor) return { key: 'high', label: 'Alto' };
  return { key: 'over', label: 'Atenção' };
}

export interface MuscleVolumeGroup {
  muscleId: string;
  sets: number;
  directSets: number;
  effectiveSets: number;
  volume: number;
  band: MuscleVolumeBand;
  exercises: { name: string; sets: number }[];
}

export interface MuscleVolumeReport {
  period: string;
  mode: string;
  totalValidSets: number;
  totalSessions: number;
  groups: MuscleVolumeGroup[];
  scoreMap: Record<string, number>;
}

export function computeMuscleVolume(
  sessions: readonly WorkoutSession[],
  {
    resolveMeta = (ex: SessionExercise) => ({ primaryMuscle: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles }),
    displayUnit = 'kg' as WeightUnit,
    mode = 'effective',
    period = 'week',
    weekOffset = 0,
    referenceDate = new Date()
  }: {
    resolveMeta?: (ex: SessionExercise) => { primaryMuscle?: string; secondaryMuscles?: string[] };
    displayUnit?: WeightUnit;
    mode?: 'effective' | 'direct';
    period?: 'week' | '7d' | '30d' | 'all';
    weekOffset?: number;
    referenceDate?: Date;
  } = {}
): MuscleVolumeReport {
  let filtered = Array.isArray(sessions) ? [...sessions] : [];

  if (period === 'week') {
    const { start, end } = getWeekBounds(weekOffset, referenceDate);
    filtered = filtered.filter((s) => {
      const dt = new Date(s.finishedAt || s.startedAt);
      return dt >= start && dt <= end;
    });
  } else if (period === '7d' || period === '30d') {
    const days = period === '7d' ? 7 : 30;
    const cutoff = new Date(referenceDate.getTime() - days * 86400000);
    filtered = filtered.filter((s) => {
      const dt = new Date(s.finishedAt || s.startedAt);
      return dt >= cutoff && dt <= referenceDate;
    });
  }

  const map = new Map<string, {
    muscleId: string;
    directSets: number;
    effectiveSets: number;
    volume: number;
    exerciseMap: Map<string, { name: string; direct: number; effective: number }>;
  }>();
  let totalValidSets = 0;

  const addCredit = (muscleId: string, creditSets: number, volumeCredit: number, exName: string, isDirect: boolean) => {
    if (!muscleId) return;
    if (!map.has(muscleId)) {
      map.set(muscleId, {
        muscleId,
        directSets: 0,
        effectiveSets: 0,
        volume: 0,
        exerciseMap: new Map()
      });
    }
    const bucket = map.get(muscleId)!;
    if (isDirect) bucket.directSets += creditSets;
    bucket.effectiveSets += creditSets;
    bucket.volume += volumeCredit;

    if (exName) {
      const prev = bucket.exerciseMap.get(exName) || { name: exName, direct: 0, effective: 0 };
      if (isDirect) prev.direct += creditSets;
      prev.effective += creditSets;
      bucket.exerciseMap.set(exName, prev);
    }
  };

  for (const sess of filtered) {
    const sessUnit = sess.unit || 'kg';
    for (const ex of sess.exercises || []) {
      const validSets = (ex.sets || []).filter((st: SessionSet) => st.completed && !isWarmupSet(st));
      if (!validSets.length) continue;

      totalValidSets += validSets.length;
      const meta = resolveMeta(ex);
      const primary = meta.primaryMuscle || ex.primaryMuscle || '';
      const secondary = Array.isArray(meta.secondaryMuscles) && meta.secondaryMuscles.length
        ? meta.secondaryMuscles
        : (Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles : []);

      let exVol = 0;
      if (ex.type !== 'timed') {
        for (const st of validSets) {
          const w = convertWeight(st.weight, sessUnit, displayUnit);
          exVol += w * (Number(st.reps) || 0);
        }
      }

      if (primary === 'full_body') {
        for (const region of FULL_BODY_DISTRIBUTED) {
          addCredit(region, validSets.length * 0.5, exVol / FULL_BODY_DISTRIBUTED.length, ex.name, true);
        }
      } else if (primary) {
        addCredit(primary, validSets.length, exVol, ex.name, true);
      }

      for (const sec of secondary) {
        if (!sec || sec === primary) continue;
        addCredit(sec, validSets.length * 0.5, exVol * 0.5, ex.name, false);
      }
    }
  }

  const groups: MuscleVolumeGroup[] = [];
  const scoreMap: Record<string, number> = {};

  for (const bucket of map.values()) {
    const sets = roundClean(mode === 'direct' ? bucket.directSets : bucket.effectiveSets);
    if (sets <= 0) continue;
    const exercises = Array.from(bucket.exerciseMap.values())
      .map((item) => ({
        name: item.name,
        sets: roundClean(mode === 'direct' ? item.direct : item.effective)
      }))
      .filter((item) => item.sets > 0)
      .sort((a, b) => b.sets - a.sets);

    scoreMap[bucket.muscleId] = sets;
    groups.push({
      muscleId: bucket.muscleId,
      sets,
      directSets: roundClean(bucket.directSets),
      effectiveSets: roundClean(bucket.effectiveSets),
      volume: Math.round(bucket.volume),
      band: getMuscleVolumeBand(sets, period),
      exercises
    });
  }

  groups.sort((a, b) => b.sets - a.sets || b.volume - a.volume);

  return {
    period,
    mode,
    totalValidSets,
    totalSessions: filtered.length,
    groups,
    scoreMap
  };
}

function getMondayKey(date: Date): string {
  const { start } = getWeekBounds(0, date);
  const y = start.getFullYear();
  const m = String(start.getMonth() + 1).padStart(2, '0');
  const d = String(start.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface WeeklyStreakResult {
  currentStreak: number;
  bestStreak: number;
  weeklyTarget: number;
  currentWeekDone: number;
  monthSessionsCount: number;
}

export function computeWeeklyStreak(
  sessions: readonly WorkoutSession[],
  workouts: readonly Workout[] = [],
  referenceDate = new Date()
): WeeklyStreakResult {
  const plannedDays = new Set<number>();
  for (const w of workouts) {
    for (const d of w.days || []) plannedDays.add(d);
  }
  const weeklyTarget = Math.max(1, plannedDays.size || 1);

  const weekCounts = new Map<string, number>();
  let monthSessionsCount = 0;
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();

  for (const s of sessions) {
    const dt = new Date(s.finishedAt || s.startedAt);
    if (Number.isNaN(dt.getTime())) continue;
    if (dt.getFullYear() === refYear && dt.getMonth() === refMonth) {
      monthSessionsCount += 1;
    }
    const key = getMondayKey(dt);
    weekCounts.set(key, (weekCounts.get(key) || 0) + 1);
  }

  const currentWeekBounds = getWeekBounds(0, referenceDate);
  const currentWeekKey = getMondayKey(currentWeekBounds.start);
  const currentWeekDone = weekCounts.get(currentWeekKey) || 0;

  let currentStreak = 0;
  let offset = currentWeekDone >= weeklyTarget ? 0 : -1;
  while (offset >= -260) {
    const { start } = getWeekBounds(offset, referenceDate);
    const key = getMondayKey(start);
    const done = weekCounts.get(key) || 0;
    if (done >= weeklyTarget) {
      currentStreak += 1;
      offset -= 1;
    } else {
      break;
    }
  }

  let bestStreak = currentStreak;
  const allWeekKeys = Array.from(weekCounts.keys()).sort();
  if (allWeekKeys.length > 0) {
    const firstParts = allWeekKeys[0].split('-').map(Number);
    const cursor = new Date(firstParts[0], firstParts[1] - 1, firstParts[2], 12, 0, 0);
    const endCursor = new Date(
      currentWeekBounds.start.getFullYear(),
      currentWeekBounds.start.getMonth(),
      currentWeekBounds.start.getDate(),
      23, 59, 59
    );
    let run = 0;
    while (cursor <= endCursor) {
      const k = getMondayKey(cursor);
      if ((weekCounts.get(k) || 0) >= weeklyTarget) {
        run += 1;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
      cursor.setDate(cursor.getDate() + 7);
    }
  }

  return {
    currentStreak,
    bestStreak,
    weeklyTarget,
    currentWeekDone,
    monthSessionsCount
  };
}

export interface PRBoardRecord {
  name: string;
  type: 'strength' | 'timed';
  durationUnit: DurationUnit;
  primaryMuscle: string;
  sessionsCount: number;
  bestWeight: number;
  bestWeightReps: number;
  bestWeightDate: string;
  best1RM: number;
  best1RMDate: string;
  bestVolume: number;
  bestVolumeDate: string;
  bestDuration: number;
  bestDurationDate: string;
  repMaxes: Record<number, number>;
}

export function computePRBoard(
  sessions: readonly WorkoutSession[],
  {
    displayUnit = 'kg' as WeightUnit,
    formula = 'epley' as OneRepMaxFormula,
    resolveMeta = (ex: SessionExercise) => ({ primaryMuscle: ex.primaryMuscle })
  }: {
    displayUnit?: WeightUnit;
    formula?: OneRepMaxFormula;
    resolveMeta?: (ex: SessionExercise) => { primaryMuscle?: string };
  } = {}
): PRBoardRecord[] {
  const map = new Map<string, PRBoardRecord>();
  const repMilestones = [5, 8, 10, 12];

  const sorted = [...sessions].sort(
    (a, b) => new Date(a.finishedAt || a.startedAt).getTime() - new Date(b.finishedAt || b.startedAt).getTime()
  );

  for (const sess of sorted) {
    const dt = sess.finishedAt || sess.startedAt;
    const sessUnit = sess.unit || 'kg';

    for (const ex of sess.exercises || []) {
      const validSets = (ex.sets || []).filter((st: SessionSet) => st.completed && !isWarmupSet(st));
      if (!validSets.length) continue;

      const key = (ex.name || '').trim().toLowerCase();
      if (!key) continue;

      if (!map.has(key)) {
        const meta = resolveMeta(ex);
        map.set(key, {
          name: ex.name.trim(),
          type: ex.type === 'timed' ? 'timed' : 'strength',
          durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
          primaryMuscle: meta.primaryMuscle || ex.primaryMuscle || '',
          sessionsCount: 0,
          bestWeight: 0,
          bestWeightReps: 0,
          bestWeightDate: '',
          best1RM: 0,
          best1RMDate: '',
          bestVolume: 0,
          bestVolumeDate: '',
          bestDuration: 0,
          bestDurationDate: '',
          repMaxes: {}
        });
      }

      const rec = map.get(key)!;
      rec.sessionsCount += 1;

      if (ex.type === 'timed') {
        let sessTotal = 0;
        for (const st of validSets) {
          const d = Number(st.duration) || 0;
          sessTotal += d;
          if (d > rec.bestDuration) {
            rec.bestDuration = roundClean(d);
            rec.bestDurationDate = dt;
          }
        }
        if (sessTotal > rec.bestVolume) {
          rec.bestVolume = roundClean(sessTotal);
          rec.bestVolumeDate = dt;
        }
      } else {
        let sessVol = 0;
        for (const st of validSets) {
          const w = convertWeight(st.weight, sessUnit, displayUnit);
          const r = Number(st.reps) || 0;
          sessVol += w * r;

          if (w > rec.bestWeight || (w === rec.bestWeight && r > rec.bestWeightReps)) {
            rec.bestWeight = w;
            rec.bestWeightReps = r;
            rec.bestWeightDate = dt;
          }

          const est = estimateOneRepMax(w, r, formula);
          if (est > rec.best1RM) {
            rec.best1RM = est;
            rec.best1RMDate = dt;
          }

          if (w > 0) {
            for (const m of repMilestones) {
              if (r >= m && w > (rec.repMaxes[m] || 0)) {
                rec.repMaxes[m] = w;
              }
            }
          }
        }
        if (sessVol > rec.bestVolume) {
          rec.bestVolume = Math.round(sessVol);
          rec.bestVolumeDate = dt;
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    b.best1RM - a.best1RM || b.bestWeight - a.bestWeight || b.sessionsCount - a.sessionsCount
  );
}

export interface SessionComparison {
  previousSessionId: string;
  previousDate: string;
  volumeDelta: number;
  volumeDeltaPct: number | null;
  setsDelta: number;
  durationDeltaSec: number;
}

export function compareWithPreviousSession(
  sessions: readonly WorkoutSession[],
  targetSession: WorkoutSession | null | undefined,
  displayUnit: WeightUnit = 'kg'
): SessionComparison | null {
  if (!targetSession) return null;
  const targetTime = new Date(targetSession.finishedAt || targetSession.startedAt).getTime();
  if (Number.isNaN(targetTime)) return null;
  const targetNameKey = (targetSession.workoutName || '').trim().toLowerCase();

  const previous = [...sessions]
    .filter((s) => {
      if (!s || s.id === targetSession.id) return false;
      const t = new Date(s.finishedAt || s.startedAt).getTime();
      if (Number.isNaN(t) || t >= targetTime) return false;
      if (targetSession.workoutId && s.workoutId && s.workoutId === targetSession.workoutId) return true;
      return (s.workoutName || '').trim().toLowerCase() === targetNameKey;
    })
    .sort((a, b) => new Date(b.finishedAt || b.startedAt).getTime() - new Date(a.finishedAt || a.startedAt).getTime())[0];

  if (!previous) return null;

  const curStats = computeSessionStats(targetSession, displayUnit);
  const prevStats = computeSessionStats(previous, displayUnit);
  const volumeDelta = roundClean(curStats.totalVolume - prevStats.totalVolume);
  const volumeDeltaPct = prevStats.totalVolume > 0
    ? roundClean((volumeDelta / prevStats.totalVolume) * 100)
    : null;

  return {
    previousSessionId: previous.id,
    previousDate: previous.finishedAt || previous.startedAt,
    volumeDelta,
    volumeDeltaPct,
    setsDelta: curStats.completedSets - prevStats.completedSets,
    durationDeltaSec: (Number(targetSession.durationSeconds) || 0) - (Number(previous.durationSeconds) || 0)
  };
}

export function recalculateSessionPRs(
  sessions: readonly WorkoutSession[],
  targetSession: WorkoutSession | null | undefined,
  { formula = 'epley' }: { formula?: OneRepMaxFormula } = {}
): SessionStats | null {
  if (!targetSession) return null;
  const targetTime = new Date(targetSession.finishedAt || targetSession.startedAt).getTime();
  const priorSessions = sessions.filter((s) => {
    if (!s || s.id === targetSession.id) return false;
    const t = new Date(s.finishedAt || s.startedAt).getTime();
    return !Number.isNaN(t) && t < targetTime;
  });

  const sessUnit = targetSession.unit || 'kg';
  for (const ex of targetSession.exercises || []) {
    for (const st of ex.sets || []) {
      const pr = evaluateSetPR(priorSessions, ex, st, sessUnit, targetSession.id, formula);
      Object.assign(st, pr);
    }
  }

  const stats = computeSessionStats(targetSession, sessUnit);
  targetSession.totalVolume = stats.totalVolume;
  targetSession.completedSets = stats.completedSets;
  targetSession.totalSets = stats.totalSets;
  targetSession.prCount = stats.prCount;
  return stats;
}

export function computeRelativeStrength(oneRepMax: number, bodyWeight: number): number {
  const orm = Number(oneRepMax) || 0;
  const bw = Number(bodyWeight) || 0;
  if (orm <= 0 || bw <= 0) return 0;
  return roundClean(orm / bw);
}

export interface BodyWeightTrendPoint {
  id: string;
  dateStr: string;
  label: string;
  fullDate: string;
  weight: number;
  avg7d: number;
  bodyFat: number | null;
}

export interface BodyWeightTrend {
  points: BodyWeightTrendPoint[];
  latestWeight: number;
  latestAvg7d: number;
  delta30d: number | null;
  latestDate: string;
}

export function computeBodyWeightTrend(
  bodyMetrics: readonly BodyMetricEntry[] = [],
  displayUnit: WeightUnit = 'kg'
): BodyWeightTrend {
  const valid = bodyMetrics
    .filter((m) => m && m.date && Number(m.weight) > 0)
    .map((m) => {
      const dateStr = String(m.date).slice(0, 10);
      const parts = dateStr.split('-').map(Number);
      const ts = parts.length === 3
        ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0).getTime()
        : new Date(m.date).getTime();
      return {
        ...m,
        dateStr,
        ts,
        weightDisplay: convertWeight(m.weight, m.unit || 'kg', displayUnit)
      };
    })
    .filter((m) => Number.isFinite(m.ts))
    .sort((a, b) => a.ts - b.ts);

  if (!valid.length) {
    return {
      points: [],
      latestWeight: 0,
      latestAvg7d: 0,
      delta30d: null,
      latestDate: ''
    };
  }

  const points = valid.map((item) => {
    const windowStart = item.ts - 6 * 86400000;
    const inWindow = valid.filter((x) => x.ts >= windowStart && x.ts <= item.ts);
    const avg = inWindow.reduce((sum, x) => sum + x.weightDisplay, 0) / inWindow.length;
    return {
      id: item.id,
      dateStr: item.dateStr,
      label: formatDateShort(new Date(item.ts).toISOString()),
      fullDate: new Date(item.ts).toLocaleDateString('pt-BR'),
      weight: item.weightDisplay,
      avg7d: roundClean(avg),
      bodyFat: item.bodyFat ? Number(item.bodyFat) : null
    };
  });

  const latest = points[points.length - 1];
  const latestTs = valid[valid.length - 1].ts;
  const cutoff30 = latestTs - 30 * 86400000;
  const base30 = valid.find((x) => x.ts >= cutoff30 && x.ts < latestTs);
  const delta30d = base30 ? roundClean(latest.weight - base30.weightDisplay) : null;

  return {
    points,
    latestWeight: latest.weight,
    latestAvg7d: latest.avg7d,
    delta30d,
    latestDate: latest.dateStr
  };
}
