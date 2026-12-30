import assert from 'node:assert/strict';
import test from 'node:test';

import { createDefaultState } from '../src/core/default-data.js';
import { parseBackupJSON } from '../src/services/backup.js';
import { esc, formatClock, formatVolume } from '../src/utils/format.js';
import {
  calculatePlatesPerSide,
  compareWithPreviousSession,
  computeBodyWeightTrend,
  computeMuscleVolume,
  computePRBoard,
  computeProgressionTarget,
  computeRelativeStrength,
  computeSessionStats,
  computeWeeklyStreak,
  computeWeeklySummary,
  convertWeight,
  estimateOneRepMax,
  evaluateSetPR,
  formatEffortLabel,
  formatLastTimeSummary,
  generateWarmupSets,
  getLastExerciseHistory,
  parseRepsTargetRange,
  recalculateSessionPRs
} from '../src/utils/workout-math.js';

test('createDefaultState carrega plano PPL + Upper/Lower com 5 treinos (Seg-Qua, Sex-Sab), 56 séries e biblioteca preenchida', () => {
  const def = createDefaultState();
  assert.equal(def.plans.length, 1);
  assert.equal(def.plans[0].workouts.length, 5);
  const days = new Set(def.plans[0].workouts.flatMap((w) => w.days));
  assert.deepEqual([...days].sort(), [1, 2, 3, 5, 6]);
  assert.ok(!days.has(4), 'Quinta deve ser descanso de musculação');
  assert.ok(!days.has(0), 'Domingo deve ser descanso ativo');
  const totalSets = def.plans[0].workouts.reduce(
    (sum, w) => sum + w.exercises.reduce((acc, ex) => acc + ex.sets, 0),
    0
  );
  assert.equal(totalSets, 56);
  assert.ok(def.exerciseLibrary.length >= 18);
});

test('convertWeight converte kg <-> lb com arredondamento em 0.5', () => {
  assert.equal(convertWeight(100, 'kg', 'kg'), 100);
  assert.equal(convertWeight(100, 'kg', 'lb'), 220.5);
  assert.equal(convertWeight(220.5, 'lb', 'kg'), 100);
});

test('computeSessionStats e evaluateSetPR calculam volume e recordes corretamente', () => {
  const prevSession = {
    id: 's1',
    unit: 'kg',
    finishedAt: '2026-12-01T10:00:00.000Z',
    exercises: [
      {
        name: 'Supino reto',
        type: 'strength',
        sets: [
          { weight: 60, reps: 8, completed: true },
          { weight: 60, reps: 7, completed: true },
          { weight: 65, reps: 5, completed: false }
        ]
      }
    ]
  };

  const stats = computeSessionStats(prevSession, 'kg');
  assert.equal(stats.completedSets, 2);
  assert.equal(stats.totalSets, 3);
  assert.equal(stats.totalVolume, 60 * 8 + 60 * 7);

  const last = getLastExerciseHistory([prevSession], 'supino reto');
  assert.equal(last.completedSets.length, 2);

  // Supera carga máxima (62.5 > 60)
  const prW = evaluateSetPR([prevSession], { name: 'Supino reto', type: 'strength' }, { weight: 62.5, reps: 6, completed: true }, 'kg');
  assert.equal(prW.prWeight, true);
  assert.equal(prW.prReps, false);

  // Supera repetições na mesma carga (60 x 9 > 60 x 8)
  const prR = evaluateSetPR([prevSession], { name: 'Supino reto', type: 'strength' }, { weight: 60, reps: 9, completed: true }, 'kg');
  assert.equal(prR.prWeight, false);
  assert.equal(prR.prReps, true);
});

test('computeWeeklySummary contabiliza sessões e volume da semana', () => {
  const def = createDefaultState();
  const refDate = new Date(2026, 11, 2, 12, 0, 0); // Quarta 02/12/2026
  const sessions = [
    {
      id: 's1',
      unit: 'kg',
      finishedAt: new Date(2026, 11, 1, 18, 0, 0).toISOString(),
      exercises: [{ name: 'Agachamento livre', type: 'strength', sets: [{ weight: 80, reps: 10, completed: true }] }]
    }
  ];
  const summary = computeWeeklySummary(sessions, def.plans[0].workouts, 'kg', 0, refDate);
  assert.equal(summary.plannedCount, 5);
  assert.equal(summary.doneCount, 1);
  assert.equal(summary.totalVolume, 800);
});

test('formatadores e parseBackupJSON protegem contra HTML e JSON inválido', () => {
  assert.equal(esc('<script>"x"</script>'), '&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  assert.equal(formatClock(95), '01:35');
  assert.match(formatVolume(12500, 'kg'), /12,5k kg/);
  assert.throws(() => parseBackupJSON('{}'));
  const valid = parseBackupJSON(JSON.stringify({ data: createDefaultState() }));
  assert.equal(valid.plans.length, 1);
});

test('séries de aquecimento (warmup) são excluídas de volume, PRs e histórico de trabalho', () => {
  const sessionWithWarmup = {
    id: 's_w1',
    unit: 'kg',
    finishedAt: '2026-12-02T10:00:00.000Z',
    exercises: [
      {
        name: 'Agachamento livre',
        type: 'strength',
        sets: [
          { setType: 'warmup', weight: 40, reps: 8, completed: true },
          { setType: 'warmup', weight: 70, reps: 4, completed: true },
          { setType: 'normal', weight: 100, reps: 6, completed: true },
          { setType: 'failure', weight: 100, reps: 7, completed: true }
        ]
      }
    ]
  };

  const stats = computeSessionStats(sessionWithWarmup, 'kg');
  assert.equal(stats.completedSets, 2);
  assert.equal(stats.totalSets, 2);
  assert.equal(stats.warmupCompletedSets, 2);
  assert.equal(stats.warmupTotalSets, 2);
  assert.equal(stats.totalVolume, 100 * 6 + 100 * 7);

  // Última vez filtra aquecimentos para pré-preencher séries válidas
  const last = getLastExerciseHistory([sessionWithWarmup], 'Agachamento livre');
  assert.equal(last.completedSets.length, 2);
  assert.equal(last.completedSets[0].weight, 100);

  // Série marcada como warmup nunca dispara PR
  const warmupPr = evaluateSetPR(
    [sessionWithWarmup],
    { name: 'Agachamento livre', type: 'strength' },
    { setType: 'warmup', weight: 150, reps: 10, completed: true },
    'kg'
  );
  assert.equal(warmupPr.prWeight, false);
  assert.equal(warmupPr.prReps, false);
});

test('generateWarmupSets cria rampa progressiva arredondada ao passo e sem duplicatas', () => {
  const heavy = generateWarmupSets(100, { weightStep: 2.5, unit: 'kg' });
  assert.equal(heavy.length, 3);
  assert.deepEqual(
    heavy.map((s) => [s.weight, s.reps, s.setType]),
    [[50, 8, 'warmup'], [70, 5, 'warmup'], [85, 2, 'warmup']]
  );

  const mid = generateWarmupSets(40, { weightStep: 2.5, unit: 'kg' });
  assert.equal(mid.length, 2);
  assert.deepEqual(mid.map((s) => s.weight), [20, 30]);

  const light = generateWarmupSets(16, { weightStep: 2, unit: 'kg' });
  assert.equal(light.length, 1);
  assert.equal(light[0].weight, 8);

  assert.deepEqual(generateWarmupSets(0), []);
});

test('calculatePlatesPerSide calcula anilhas por lado em kg, lb e sem barra', () => {
  // 100 kg com barra olímpica de 20 kg -> 40 kg por lado = 1x25 + 1x15
  const r100 = calculatePlatesPerSide(100, { barWeight: 20, unit: 'kg' });
  assert.equal(r100.exact, true);
  assert.equal(r100.perSideAchieved, 40);
  assert.equal(r100.achievedTotal, 100);
  assert.deepEqual(r100.platesPerSide, [
    { weight: 25, count: 1 },
    { weight: 15, count: 1 }
  ]);

  // 87.5 kg com barra 20 kg -> 33.75 kg por lado = 25 + 5 + 2.5 + 1.25
  const r875 = calculatePlatesPerSide(87.5, { barWeight: 20, unit: 'kg' });
  assert.equal(r875.exact, true);
  assert.equal(r875.perSideAchieved, 33.75);
  assert.equal(r875.achievedTotal, 87.5);

  // 225 lb com barra 45 lb -> 90 lb por lado = 2x45
  const rLb = calculatePlatesPerSide(225, { barWeight: 45, unit: 'lb' });
  assert.equal(rLb.exact, true);
  assert.deepEqual(rLb.platesPerSide, [{ weight: 45, count: 2 }]);

  // Carga menor que a barra
  const rLow = calculatePlatesPerSide(15, { barWeight: 20, unit: 'kg' });
  assert.equal(rLow.platesPerSide.length, 0);
  assert.equal(rLow.achievedTotal, 20);
  assert.equal(rLow.exact, false);

  // Leg press (sem barra = 0 kg) com 120 kg -> 60 kg por lado = 2x25 + 1x10
  const rMachine = calculatePlatesPerSide(120, { barWeight: 0, unit: 'kg' });
  assert.equal(rMachine.exact, true);
  assert.equal(rMachine.perSideAchieved, 60);
});

test('parseRepsTargetRange, formatEffortLabel e computeProgressionTarget funcionam para dupla progressão', () => {
  assert.deepEqual(parseRepsTargetRange('6-10'), { min: 6, max: 10 });
  assert.deepEqual(parseRepsTargetRange('8–12'), { min: 8, max: 12 });
  assert.deepEqual(parseRepsTargetRange('10 por perna'), { min: 10, max: 10 });

  assert.equal(formatEffortLabel(1, 'rir'), 'RIR 1');
  assert.equal(formatEffortLabel(1, 'rpe'), 'RPE 9');
  assert.equal(formatEffortLabel(0.5, 'rpe'), 'RPE 9,5');
  assert.equal(formatEffortLabel(2, 'off'), '');

  // Caso 1: todas as séries válidas atingiram o topo (10 reps) -> sugere subir carga
  const historyCeiling = {
    unit: 'kg',
    completedSets: [
      { setType: 'normal', weight: 30, reps: 10, completed: true },
      { setType: 'normal', weight: 30, reps: 10, completed: true }
    ]
  };
  const progUp = computeProgressionTarget(
    { name: 'Supino inclinado', type: 'strength', repsTarget: '6-10' },
    historyCeiling,
    { weightStep: 2.5, unit: 'kg' }
  );
  assert.equal(progUp.action, 'increase_weight');
  assert.equal(progUp.suggestedWeight, 32.5);
  assert.equal(progUp.suggestedReps, 6);

  // Caso 2: ainda não atingiu o topo -> sugere manter carga e buscar +1 rep
  const historyMid = {
    unit: 'kg',
    completedSets: [
      { setType: 'normal', weight: 30, reps: 9, completed: true },
      { setType: 'normal', weight: 30, reps: 8, completed: true }
    ]
  };
  const progReps = computeProgressionTarget(
    { name: 'Supino inclinado', type: 'strength', repsTarget: '6-10' },
    historyMid,
    { weightStep: 2.5, unit: 'kg' }
  );
  assert.equal(progReps.action, 'add_reps');
  assert.equal(progReps.suggestedWeight, 30);
  assert.equal(progReps.suggestedReps, 9);
});

test('computeMuscleVolume contabiliza séries efetivas (1x/0.5x), diretas e exclui aquecimentos', () => {
  const refDate = new Date(2026, 11, 2, 12, 0, 0); // Quarta 02/12/2026
  const sessions = [
    {
      id: 's_m1',
      unit: 'kg',
      finishedAt: new Date(2026, 11, 1, 18, 0, 0).toISOString(),
      exercises: [
        {
          name: 'Supino reto',
          type: 'strength',
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps', 'shoulders'],
          sets: [
            { setType: 'warmup', weight: 40, reps: 10, completed: true },
            { setType: 'normal', weight: 80, reps: 8, completed: true },
            { setType: 'normal', weight: 80, reps: 8, completed: true },
            { setType: 'normal', weight: 80, reps: 7, completed: false }
          ]
        }
      ]
    }
  ];

  const eff = computeMuscleVolume(sessions, {
    mode: 'effective',
    period: 'week',
    referenceDate: refDate
  });
  assert.equal(eff.totalValidSets, 2);
  assert.equal(eff.scoreMap.chest, 2);
  assert.equal(eff.scoreMap.triceps, 1);
  assert.equal(eff.scoreMap.shoulders, 1);

  const dir = computeMuscleVolume(sessions, {
    mode: 'direct',
    period: 'week',
    referenceDate: refDate
  });
  assert.equal(dir.scoreMap.chest, 2);
  assert.equal(dir.scoreMap.triceps, undefined);
});

test('estimateOneRepMax suporta Epley e Brzycki e evaluateSetPR detecta pr1RM', () => {
  assert.equal(estimateOneRepMax(100, 10, 'epley'), 133.33);
  assert.equal(estimateOneRepMax(100, 10, 'brzycki'), 133.33);
  assert.equal(estimateOneRepMax(100, 5, 'brzycki'), 112.5);
  assert.equal(estimateOneRepMax(100, 1, 'brzycki'), 100);

  const prev = {
    id: 's_prev',
    unit: 'kg',
    finishedAt: '2026-12-01T10:00:00.000Z',
    exercises: [{
      name: 'Supino reto',
      type: 'strength',
      sets: [{ weight: 80, reps: 6, completed: true }] // e1RM = 96
    }]
  };

  // 77.5 kg x 10 -> e1RM = 103.33 (> 96) sem bater maior carga (77.5 < 80)
  const pr = evaluateSetPR([prev], { name: 'Supino reto', type: 'strength' }, { weight: 77.5, reps: 10, completed: true }, 'kg');
  assert.equal(pr.prWeight, false);
  assert.equal(pr.pr1RM, true);
});

test('computeWeeklyStreak, computePRBoard, compareWithPreviousSession e recalculateSessionPRs funcionam', () => {
  const workouts = [{ id: 'w1', name: 'Push', days: [1, 3] }]; // meta = 2 treinos/semana
  const refDate = new Date(2026, 11, 16, 12, 0, 0); // Quarta 16/12/2026
  const sessions = [
    // Semana -2 (01/12 e 03/12): 2 treinos (bateu meta)
    { id: 's1', workoutId: 'w1', workoutName: 'Push', unit: 'kg', durationSeconds: 2400, finishedAt: new Date(2026, 11, 1, 18, 0).toISOString(), exercises: [{ name: 'Supino reto', type: 'strength', primaryMuscle: 'chest', sets: [{ weight: 70, reps: 10, completed: true }] }] },
    { id: 's2', workoutId: 'w1', workoutName: 'Push', unit: 'kg', durationSeconds: 2500, finishedAt: new Date(2026, 11, 3, 18, 0).toISOString(), exercises: [{ name: 'Supino reto', type: 'strength', primaryMuscle: 'chest', sets: [{ weight: 75, reps: 8, completed: true }] }] },
    // Semana -1 (08/12 e 10/12): 2 treinos (bateu meta)
    { id: 's3', workoutId: 'w1', workoutName: 'Push', unit: 'kg', durationSeconds: 2600, finishedAt: new Date(2026, 11, 8, 18, 0).toISOString(), exercises: [{ name: 'Supino reto', type: 'strength', primaryMuscle: 'chest', sets: [{ weight: 80, reps: 5, completed: true }] }] },
    { id: 's4', workoutId: 'w1', workoutName: 'Push', unit: 'kg', durationSeconds: 2700, finishedAt: new Date(2026, 11, 10, 18, 0).toISOString(), exercises: [{ name: 'Supino reto', type: 'strength', primaryMuscle: 'chest', sets: [{ weight: 80, reps: 8, completed: true }] }] }
  ];

  const streak = computeWeeklyStreak(sessions, workouts, refDate);
  assert.equal(streak.weeklyTarget, 2);
  assert.equal(streak.currentStreak, 2);
  assert.equal(streak.bestStreak, 2);
  assert.equal(streak.monthSessionsCount, 4);

  const board = computePRBoard(sessions, { displayUnit: 'kg' });
  assert.equal(board.length, 1);
  assert.equal(board[0].bestWeight, 80);
  assert.equal(board[0].repMaxes[5], 80);
  assert.equal(board[0].repMaxes[8], 80);
  assert.equal(board[0].repMaxes[10], 70);

  const comp = compareWithPreviousSession(sessions, sessions[3], 'kg');
  assert.equal(comp.previousSessionId, 's3');
  assert.equal(comp.volumeDelta, 80 * 8 - 80 * 5);

  // Recalcular PRs de s4 contra s1..s3
  const recalc = recalculateSessionPRs(sessions, sessions[3]);
  assert.equal(recalc.prCount, 1);
  assert.equal(sessions[3].exercises[0].sets[0].prReps, true);
});

test('computeBodyWeightTrend e computeRelativeStrength calculam média móvel 7d, delta 30d e força relativa', () => {
  const metrics = [
    { id: 'b1', date: '2026-12-01', weight: 82.0, unit: 'kg' },
    { id: 'b2', date: '2026-12-10', weight: 81.0, unit: 'kg' },
    { id: 'b3', date: '2026-12-12', weight: 80.4, unit: 'kg' },
    { id: 'b4', date: '2026-12-15', weight: 80.0, unit: 'kg' }
  ];

  const trend = computeBodyWeightTrend(metrics, 'kg');
  assert.equal(trend.latestWeight, 80);
  // Janela 7d de 15/12 inclui 10/12 (81.0), 12/12 (80.4), 15/12 (80.0) -> média 80.47
  assert.equal(trend.latestAvg7d, 80.47);
  assert.equal(trend.delta30d, -2);
  assert.equal(computeRelativeStrength(120, 80), 1.5);
});

test('calculatePlatesPerSide limita flatPlates com valores gigantes e formatLastTimeSummary escapa HTML', () => {
  const huge = calculatePlatesPerSide(1_000_000_000, { barWeight: 20, unit: 'kg' });
  assert.ok(huge.flatPlates.length <= 24);

  const xssHtml = formatLastTimeSummary({
    session: { finishedAt: '2026-12-01T10:00:00.000Z' },
    unit: 'kg',
    exercise: { name: 'Teste', type: 'strength' },
    completedSets: [{ weight: 50, reps: '<img src=x onerror=alert(1)>', completed: true }]
  }, '<script>');
  assert.ok(!xssHtml.includes('<script>'));
  assert.ok(!xssHtml.includes('<img'));
});
