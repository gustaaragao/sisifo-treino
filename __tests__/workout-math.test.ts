import { DEFAULT_PLAN_ID, createDefaultState } from '@/core/default-data';
import {
  calculatePlatesPerSide,
  computeBodyWeightTrend,
  computeMuscleVolume,
  computePRBoard,
  computeProgressionTarget,
  computeRelativeStrength,
  computeSessionStats,
  computeWeeklyStreak,
  computeWeeklySummary,
  compareWithPreviousSession,
  convertWeight,
  estimateOneRepMax,
  evaluateSetPR,
  formatEffortLabel,
  generateWarmupSets,
  parseRepsTargetRange,
  recalculateSessionPRs
} from '@/utils/workout-math';
import type { WorkoutSession } from '@/types/models';

function makeSession(overrides: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: 's1',
    workoutId: 'w_push',
    workoutName: 'Push',
    startedAt: '2026-12-28T10:00:00.000Z',
    finishedAt: '2026-12-28T10:45:00.000Z',
    durationSeconds: 2700,
    unit: 'kg',
    notes: '',
    totalVolume: 0,
    completedSets: 0,
    totalSets: 0,
    prCount: 0,
    exercises: [
      {
        exerciseId: 'ex1',
        name: 'Supino reto',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps', 'shoulders'],
        type: 'strength',
        durationUnit: 's',
        rest: 120,
        notes: '',
        sets: [
          { id: 'w1', setType: 'warmup', weight: 40, reps: 8, duration: 0, completed: true },
          { id: 'st1', setType: 'normal', weight: 80, reps: 8, duration: 0, completed: true },
          { id: 'st2', setType: 'normal', weight: 80, reps: 8, duration: 0, completed: true }
        ]
      }
    ],
    ...overrides
  };
}

test('createDefaultState carrega plano PPL + Upper/Lower com 5 treinos e 56 séries válidas', () => {
  const st = createDefaultState();
  expect(st.activePlanId).toBe(DEFAULT_PLAN_ID);
  expect(st.plans[0].workouts).toHaveLength(5);
  const totalSets = st.plans[0].workouts.reduce(
    (sum, w) => sum + w.exercises.reduce((s, e) => s + e.sets, 0),
    0
  );
  expect(totalSets).toBe(56);
  expect(st.settings.onboardingCompleted).toBe(false);
});

test('convertWeight converte kg <-> lb com arredondamento em 0.5', () => {
  expect(convertWeight(100, 'kg', 'lb')).toBe(220.5);
  expect(convertWeight(220.5, 'lb', 'kg')).toBe(100);
  expect(convertWeight(60, 'kg', 'kg')).toBe(60);
});

test('estimateOneRepMax suporta Epley e Brzycki', () => {
  expect(estimateOneRepMax(100, 1, 'epley')).toBe(100);
  expect(estimateOneRepMax(100, 10, 'epley')).toBeCloseTo(133.33, 2);
  expect(estimateOneRepMax(100, 10, 'brzycki')).toBeCloseTo(133.33, 2);
  expect(estimateOneRepMax(0, 10)).toBe(0);
});

test('séries de aquecimento são excluídas de volume, contagem e PRs', () => {
  const sess = makeSession();
  const stats = computeSessionStats(sess, 'kg');
  expect(stats.completedSets).toBe(2);
  expect(stats.totalSets).toBe(2);
  expect(stats.warmupCompletedSets).toBe(1);
  expect(stats.totalVolume).toBe(1280);
});

test('evaluateSetPR detecta PR de carga, reps e 1RM somente quando há histórico', () => {
  const first = makeSession({ id: 'old', finishedAt: '2026-12-20T10:00:00.000Z' });
  const ex = { name: 'Supino reto', type: 'strength' as const, durationUnit: 's' as const };

  expect(evaluateSetPR([], ex, { id: 'a', weight: 100, reps: 5, duration: 0, completed: true }, 'kg')).toEqual({
    prWeight: false, prReps: false, prDuration: false, pr1RM: false
  });

  const pr = evaluateSetPR([first], ex, { id: 'b', weight: 85, reps: 8, duration: 0, completed: true }, 'kg');
  expect(pr.prWeight).toBe(true);
  expect(pr.pr1RM).toBe(true);
});

test('generateWarmupSets cria rampa progressiva sem duplicatas', () => {
  const warmups = generateWarmupSets(100, { weightStep: 2.5, unit: 'kg' });
  expect(warmups.length).toBe(3);
  expect(warmups.every((w) => w.setType === 'warmup' && w.weight < 100)).toBe(true);
});

test('calculatePlatesPerSide calcula anilhas por lado e limita flatPlates', () => {
  const res = calculatePlatesPerSide(100, { barWeight: 20, unit: 'kg' });
  expect(res.exact).toBe(true);
  expect(res.perSideAchieved).toBe(40);
  expect(res.platesPerSide).toEqual([{ weight: 25, count: 1 }, { weight: 15, count: 1 }]);

  const huge = calculatePlatesPerSide(5000, { barWeight: 20, unit: 'kg' });
  expect(huge.flatPlates.length).toBeLessThanOrEqual(24);
});

test('parseRepsTargetRange, formatEffortLabel e computeProgressionTarget', () => {
  expect(parseRepsTargetRange('6-10')).toEqual({ min: 6, max: 10 });
  expect(formatEffortLabel(2, 'rir')).toBe('RIR 2');
  expect(formatEffortLabel(2, 'rpe')).toBe('RPE 8');
  expect(formatEffortLabel(2, 'off')).toBe('');

  const s = makeSession();
  const target = computeProgressionTarget(
    { type: 'strength', repsTarget: '6-8' },
    { session: s, unit: 'kg', exercise: s.exercises[0], completedSets: s.exercises[0].sets.filter((x) => x.setType !== 'warmup'), allCompletedSets: s.exercises[0].sets },
    { weightStep: 2.5, unit: 'kg' }
  );
  expect(target?.action).toBe('increase_weight');
  expect(target?.suggestedWeight).toBe(82.5);
  expect(target?.suggestedReps).toBe(6);
});

test('computeMuscleVolume contabiliza séries efetivas (1x/0.5x) e diretas', () => {
  const s = makeSession();
  const ref = new Date('2026-12-29T12:00:00.000Z');
  const eff = computeMuscleVolume([s], { mode: 'effective', period: 'week', referenceDate: ref });
  expect(eff.scoreMap.chest).toBe(2);
  expect(eff.scoreMap.triceps).toBe(1);

  const dir = computeMuscleVolume([s], { mode: 'direct', period: 'week', referenceDate: ref });
  expect(dir.scoreMap.chest).toBe(2);
  expect(dir.scoreMap.triceps).toBeUndefined();
});

test('computeWeeklySummary, computeWeeklyStreak, computePRBoard, compare e recalculateSessionPRs', () => {
  const s1 = makeSession({ id: 's1', startedAt: '2026-12-21T10:00:00.000Z', finishedAt: '2026-12-21T10:45:00.000Z' });
  const s2 = makeSession({
    id: 's2',
    startedAt: '2026-12-28T10:00:00.000Z',
    finishedAt: '2026-12-28T10:45:00.000Z',
    exercises: [{
      ...s1.exercises[0],
      sets: [{ id: 'n1', setType: 'normal', weight: 90, reps: 8, duration: 0, completed: true }]
    }]
  });
  const workouts = createDefaultState().plans[0].workouts.slice(0, 1);
  const ref = new Date('2026-12-29T12:00:00.000Z');

  expect(computeWeeklySummary([s2], workouts, 'kg', 0, ref).doneCount).toBe(1);
  expect(computeWeeklyStreak([s1, s2], workouts, ref).currentStreak).toBe(2);

  const board = computePRBoard([s1, s2], { displayUnit: 'kg' });
  expect(board[0].bestWeight).toBe(90);

  const comp = compareWithPreviousSession([s1, s2], s2, 'kg');
  expect(comp?.previousSessionId).toBe('s1');

  const stats = recalculateSessionPRs([s1, s2], s2);
  expect(stats?.prCount).toBe(1);
});

test('computeBodyWeightTrend e computeRelativeStrength', () => {
  const trend = computeBodyWeightTrend([
    { id: '1', date: '2026-12-01', weight: 80, unit: 'kg', notes: '' },
    { id: '2', date: '2026-12-28', weight: 78, unit: 'kg', notes: '' }
  ], 'kg');
  expect(trend.latestWeight).toBe(78);
  expect(trend.delta30d).toBe(-2);
  expect(computeRelativeStrength(117, 78)).toBe(1.5);
});
