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

export function getLastExerciseHistory(sessions, exerciseName, excludeSessionId = null) {
  const key = (exerciseName || '').trim().toLowerCase();
  if (!key) return null;

  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => new Date(b.finishedAt || b.startedAt) - new Date(a.finishedAt || a.startedAt));

  for (const sess of sorted) {
    const ex = (sess.exercises || []).find((e) => (e.name || '').trim().toLowerCase() === key);
    if (ex && ex.sets && ex.sets.some((st) => st.completed)) {
      return {
        session: sess,
        unit: sess.unit || 'kg',
        exercise: ex,
        completedSets: ex.sets.filter((st) => st.completed)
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
        if (!st.completed) continue;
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
  if (!setObj.completed) {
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
  let prCount = 0;

  for (const ex of session.exercises || []) {
    for (const st of ex.sets || []) {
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
