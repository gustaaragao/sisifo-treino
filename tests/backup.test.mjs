import assert from 'node:assert/strict';
import test from 'node:test';

import { MAX_SNAPSHOTS } from '../src/core/constants.js';
import { createDefaultState } from '../src/core/default-data.js';
import { storage } from '../src/core/storage.js';
import {
  analyzeBackupImport,
  buildSessionsCSV,
  getBackupHealth,
  mergeBackupState,
  parseBackupJSON,
  serializeBackupJSON
} from '../src/services/backup.js';

function makeSession(id, dateISO, workoutName = 'Push (Peito, Ombros e Tríceps)', weight = 60, reps = 8) {
  return {
    id,
    workoutId: 'w_push',
    workoutName,
    startedAt: dateISO,
    finishedAt: dateISO,
    durationSeconds: 3600,
    unit: 'kg',
    totalVolume: weight * reps,
    completedSets: 1,
    totalSets: 1,
    prCount: 1,
    notes: '',
    exercises: [
      {
        exerciseId: 'ex_ua_1',
        name: 'Supino reto',
        type: 'strength',
        durationUnit: 's',
        rest: 120,
        notes: 'Banco plano',
        sets: [
          {
            id: `st_${id}`,
            weight,
            reps,
            duration: 0,
            completed: true,
            prWeight: true,
            prReps: false,
            prDuration: false
          }
        ]
      }
    ]
  };
}

test('parseBackupJSON aceita envelope v2, BOM UTF-8 e texto extra ao redor (WhatsApp)', () => {
  const base = createDefaultState();
  const compact = serializeBackupJSON(base, { compact: true });

  const withBom = `\uFEFF${compact}`;
  assert.equal(parseBackupJSON(withBom).plans.length, 1);

  const fromChat = `Backup treino hoje:\n${compact}\nenviado pelo celular`;
  assert.equal(parseBackupJSON(fromChat).plans.length, 1);

  assert.throws(() => parseBackupJSON(''), /vazio/i);
  assert.throws(() => parseBackupJSON('{"plans":[]}'), /nenhuma ficha/i);
});

test('mergeBackupState mescla sessões sem duplicar e preserva fichas editadas localmente', () => {
  const current = createDefaultState();
  current.plans[0].name = 'Minha Ficha Customizada';
  current.sessions = [
    makeSession('s1', '2026-12-20T10:00:00.000Z', 'Upper A', 60, 8),
    makeSession('s2', '2026-12-22T10:00:00.000Z', 'Lower A', 100, 8)
  ];

  const incoming = createDefaultState();
  incoming.plans[0].name = 'Ficha Editada no Outro Celular';
  incoming.plans.push({
    id: 'plan_ppl',
    name: 'PPL 6x',
    updatedAt: '2026-12-25T10:00:00.000Z',
    workouts: []
  });
  incoming.sessions = [
    makeSession('s2', '2026-12-22T10:00:00.000Z', 'Lower A', 100, 8), // duplicada por ID
    makeSession('s3', '2026-12-28T10:00:00.000Z', 'Upper B', 70, 10)  // nova
  ];

  const preview = analyzeBackupImport(current, incoming);
  assert.equal(preview.newSessions, 1);
  assert.equal(preview.existingSessions, 1);
  assert.equal(preview.newPlans, 1);
  assert.equal(preview.conflictingPlans, 1);

  let seq = 1;
  const { state: merged, report } = mergeBackupState(current, incoming, {
    createId: (p) => `${p}_gen_${seq++}`
  });

  assert.equal(report.sessionsAdded, 1);
  assert.equal(report.sessionsSkipped, 1);
  assert.equal(report.plansAdded, 1);
  assert.equal(report.plansDuplicated, 1);
  assert.equal(merged.sessions.length, 3);
  assert.equal(merged.sessions[0].id, 's3'); // ordenado mais recente primeiro
  assert.equal(merged.plans.length, 3);
  assert.equal(merged.plans[0].name, 'Minha Ficha Customizada');
  assert.ok(merged.plans.some((p) => p.name === 'Ficha Editada no Outro Celular (Importada)'));
  assert.ok(merged.plans.some((p) => p.id === 'plan_ppl'));
});

test('buildSessionsCSV gera UTF-8 BOM, calcula volume e neutraliza Formula Injection', () => {
  const s = makeSession('s_csv', '2026-12-29T14:30:00.000Z', '=SUM(A1:A5)', 80, 10);
  s.exercises[0].notes = '+comando, "com aspas"';

  const csv = buildSessionsCSV([s]);
  assert.ok(csv.startsWith('\uFEFFdata,hora,treino,'));
  assert.ok(csv.includes("'=SUM(A1:A5)"));
  assert.ok(csv.includes(`"'+comando, ""com aspas"""`));
  assert.ok(csv.includes(',800,Sim,'));
});

test('getBackupHealth classifica corretamente ok, warn e danger', () => {
  const now = new Date('2026-12-30T12:00:00.000Z');
  const empty = createDefaultState();
  assert.equal(getBackupHealth(empty, now).level, 'ok');

  const noBackup = createDefaultState();
  noBackup.sessions = [makeSession('s1', '2026-12-29T12:00:00.000Z')];
  assert.equal(getBackupHealth(noBackup, now).level, 'danger');

  const upToDate = createDefaultState();
  upToDate.settings.lastBackupAt = '2026-12-29T15:00:00.000Z';
  upToDate.sessions = [makeSession('s1', '2026-12-29T12:00:00.000Z')];
  assert.equal(getBackupHealth(upToDate, now).level, 'ok');

  const twoNew = createDefaultState();
  twoNew.settings.lastBackupAt = '2026-12-20T12:00:00.000Z';
  twoNew.sessions = [
    makeSession('s1', '2026-12-25T12:00:00.000Z'),
    makeSession('s2', '2026-12-28T12:00:00.000Z')
  ];
  const warnHealth = getBackupHealth(twoNew, now);
  assert.equal(warnHealth.level, 'warn');
  assert.equal(warnHealth.newSessionsCount, 2);
});

test('cofre local de snapshots respeita MAX_SNAPSHOTS=8 e sobrevive a clearAll({ keepSnapshots: true })', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };

  await storage.clearSnapshots();
  const st = createDefaultState();
  storage.save(st);

  for (let i = 1; i <= MAX_SNAPSHOTS + 3; i++) {
    await storage.saveSnapshot(st, { reason: 'manual', label: `Snap ${i}` });
  }

  const list = await storage.listSnapshots();
  assert.equal(list.length, MAX_SNAPSHOTS);

  const first = await storage.getSnapshot(list[0].id);
  assert.ok(first && first.state && Array.isArray(first.state.plans));

  await storage.clearAll({ keepSnapshots: true });
  const afterClear = await storage.listSnapshots();
  assert.equal(afterClear.length, MAX_SNAPSHOTS);

  await storage.clearSnapshots();
  assert.equal((await storage.listSnapshots()).length, 0);
});
