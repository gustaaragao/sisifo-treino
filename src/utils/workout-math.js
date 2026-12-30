import { KG_TO_LB } from '../core/constants.js';
import {
  formatDateShort,
  formatExerciseDuration,
  formatNumber,
  roundClean,
  roundToHalf
} from './format.js';

export function convertWeight(value, fromUnit, toUnit) {
  const num = Number(value) || 0;
  if (!num || fromUnit === toUnit) return roundClean(num);
  if (fromUnit === 'kg' && toUnit === 'lb') return roundToHalf(num * KG_TO_LB);
  if (fromUnit === 'lb' && toUnit === 'kg') return roundToHalf(num / KG_TO_LB);
  return roundClean(num);
}

export function durationToSeconds(val, unit) {
  const num = Number(val) || 0;
  return unit === 'min' ? num * 60 : num;
}

export function estimateOneRepMax(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return roundClean(w);
  // Fórmula de Epley (padrão Hevy/força para 2-15 reps)
  return roundClean(w * (1 + r / 30));
}

export function getDefaultTargetNumber(repsStr, fallback = 10) {
  const match = String(repsStr || '').match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

export function parseRepsTargetRange(repsStr) {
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

export function formatEffortLabel(rir, scale = 'rir') {
  if (scale === 'off' || rir === null || rir === undefined || rir === '') return '';
  const num = Number(rir);
  if (!Number.isFinite(num) || num < 0) return '';
  if (scale === 'rpe') {
    const rpe = Math.max(5, Math.min(10, roundClean(10 - num)));
    return `RPE ${formatNumber(rpe, 1)}`;
  }
  return num >= 4 ? 'RIR 4+' : `RIR ${formatNumber(num, 1)}`;
}

export function computeProgressionTarget(exercise, history, { weightStep = 2.5, unit = 'kg' } = {}) {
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
  const allHitCeiling = range
    ? atTopWeight.every((s) => s.reps >= range.max)
    : false;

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

export function getWeekBounds(offsetWeeks = 0, referenceDate = new Date()) {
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

export function isWarmupSet(setObj) {
  return setObj?.setType === 'warmup';
}

export function normalizeSetType(value) {
  if (value === 'warmup' || value === 'dropset' || value === 'failure') return value;
  return 'normal';
}

export function generateWarmupSets(workingWeight, { weightStep = 2.5, unit = 'kg' } = {}) {
  const target = Number(workingWeight) || 0;
  if (target <= 0) return [];
  const step = Math.max(0.5, Number(weightStep) || 2.5);
  const roundToStep = (val) => {
    const rounded = Math.round(val / step) * step;
    return Math.max(0, roundClean(rounded));
  };

  const lightThreshold = unit === 'lb' ? 45 : 20;
  const midThreshold = unit === 'lb' ? 115 : 50;

  let template;
  if (target <= lightThreshold) {
    template = [{ pct: 0.5, reps: 10 }];
  } else if (target <= midThreshold) {
    template = [
      { pct: 0.5, reps: 8 },
      { pct: 0.75, reps: 4 }
    ];
  } else {
    template = [
      { pct: 0.5, reps: 8 },
      { pct: 0.7, reps: 5 },
      { pct: 0.85, reps: 2 }
    ];
  }

  const seen = new Set();
  const result = [];
  for (const item of template) {
    const w = roundToStep(target * item.pct);
    if (w >= target) continue;
    if (seen.has(w)) continue;
    seen.add(w);
    result.push({ weight: w, reps: item.reps, setType: 'warmup' });
  }
  return result;
}

export function calculatePlatesPerSide(targetWeight, { barWeight = 20, unit = 'kg', availablePlates = null } = {}) {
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

  // Trabalha em centésimos inteiros para evitar erro de ponto flutuante (ex.: 1.25)
  let remainingSideCents = Math.round(((target - bar) / 2) * 100);
  const platesPerSide = [];
  const flatPlates = [];
  let achievedSideCents = 0;

  for (const plate of plates) {
    const plateCents = Math.round(plate * 100);
    if (plateCents <= 0 || remainingSideCents < plateCents) continue;
    const count = Math.floor(remainingSideCents / plateCents);
    if (count > 0) {
      platesPerSide.push({ weight: plate, count });
      for (let i = 0; i < count; i++) flatPlates.push(plate);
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

export function getLastExerciseHistory(sessions, exerciseName, excludeSessionId = null) {
  const key = (exerciseName || '').trim().toLowerCase();
  if (!key) return null;

  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.finishedAt || b.startedAt) - new Date(a.finishedAt || a.startedAt));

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

export function formatLastTimeSummary(history, displayUnit) {
  if (!history || !history.completedSets.length) {
    return 'Primeira vez registrando este exercício.';
  }
  const ex = history.exercise;
  const parts = history.completedSets.map((st) => {
    if (ex.type === 'timed') {
      return formatExerciseDuration(st.duration, ex.durationUnit);
    }
    const w = convertWeight(st.weight, history.unit, displayUnit);
    if (w > 0) return `${formatNumber(w)} ${displayUnit} × ${st.reps}`;
    return `${st.reps} reps`;
  });
  return `<strong>Última vez (${formatDateShort(history.session.finishedAt || history.session.startedAt)}):</strong> ${parts.join(', ')}`;
}

export function getHistoricalRecords(sessions, exerciseName, displayUnit, excludeSessionId = null) {
  const key = (exerciseName || '').trim().toLowerCase();
  let hasHistory = false;
  let maxWeight = 0;
  let maxReps = 0;
  let maxDurationSec = 0;
  const maxRepsByWeight = [];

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
          maxRepsByWeight.push({ weight: w, reps: r });
        }
      }
    }
  }

  return { hasHistory, maxWeight, maxReps, maxDurationSec, maxRepsByWeight };
}

export function evaluateSetPR(sessions, exercise, setObj, displayUnit, excludeSessionId = null) {
  if (!setObj.completed || isWarmupSet(setObj)) {
    return { prWeight: false, prReps: false, prDuration: false };
  }

  const hist = getHistoricalRecords(sessions, exercise.name, displayUnit, excludeSessionId);
  if (!hist.hasHistory) {
    return { prWeight: false, prReps: false, prDuration: false };
  }

  if (exercise.type === 'timed') {
    const sec = durationToSeconds(setObj.duration, exercise.durationUnit);
    return {
      prWeight: false,
      prReps: false,
      prDuration: sec > 0 && sec > hist.maxDurationSec
    };
  }

  const w = Number(setObj.weight) || 0;
  const r = Number(setObj.reps) || 0;
  const prWeight = w > 0 && r > 0 && w > hist.maxWeight;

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

  return { prWeight, prReps, prDuration: false };
}

export function computeSessionStats(session, targetUnit = null) {
  const sessUnit = session.unit || 'kg';
  const outUnit = targetUnit || sessUnit;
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
        if (st.prWeight || st.prReps || st.prDuration) {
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

export function computeWeeklySummary(sessions, workouts, displayUnit, offsetWeeks = 0, referenceDate = new Date()) {
  const { start, end } = getWeekBounds(offsetWeeks, referenceDate);
  const plannedDays = new Set();
  for (const w of workouts) {
    for (const d of w.days || []) plannedDays.add(d);
  }

  const weekSessions = sessions.filter((s) => {
    const dt = new Date(s.finishedAt || s.startedAt);
    return dt >= start && dt <= end;
  });

  const doneDays = new Set();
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

export function getMuscleVolumeBand(sets, period = 'week') {
  const factor = period === '30d' ? 4 : 1;
  if (period === 'all') return { key: 'info', label: 'Acumulado' };
  const s = Number(sets) || 0;
  if (s < 6 * factor) return { key: 'low', label: 'Baixo' };
  if (s <= 14 * factor) return { key: 'ideal', label: 'Ideal' };
  if (s <= 20 * factor) return { key: 'high', label: 'Alto' };
  return { key: 'over', label: 'Atenção' };
}

export function computeMuscleVolume(sessions, {
  resolveMeta = (ex) => ex,
  displayUnit = 'kg',
  mode = 'effective',
  period = 'week',
  weekOffset = 0,
  referenceDate = new Date()
} = {}) {
  let filtered = Array.isArray(sessions) ? sessions : [];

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

  const map = new Map();
  let totalValidSets = 0;

  const addCredit = (muscleId, creditSets, volumeCredit, exName, isDirect) => {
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
    const bucket = map.get(muscleId);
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
      const validSets = (ex.sets || []).filter((st) => st.completed && !isWarmupSet(st));
      if (!validSets.length) continue;

      totalValidSets += validSets.length;
      const meta = resolveMeta(ex) || ex;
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

  const groups = [];
  const scoreMap = {};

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
