import assert from 'node:assert/strict';
import test from 'node:test';

import { createDefaultState } from '../src/core/default-data.js';
import { parseBackupJSON } from '../src/services/backup.js';
import { esc, formatClock, formatVolume } from '../src/utils/format.js';
import {
  computeSessionStats,
  computeWeeklySummary,
  convertWeight,
  evaluateSetPR,
  generateWarmupSets,
  getLastExerciseHistory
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
