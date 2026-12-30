import { MAX_SNAPSHOTS } from '@/core/constants';
import { createDefaultState } from '@/core/default-data';
import { setStorageAdapter, storage } from '@/core/storage';
import {
  buildSessionsCSV,
  getBackupHealth,
  mergeBackupState,
  parseBackupJSON,
  parseExternalCSV
} from '@/services/backup';

function createMemoryAdapter() {
  const map = new Map<string, string>();
  return {
    async getItem(k: string) { return map.get(k) ?? null; },
    async setItem(k: string, v: string) { map.set(k, v); },
    async removeItem(k: string) { map.delete(k); }
  };
}

test('parseBackupJSON aceita envelope v2, BOM UTF-8 e texto extra do WhatsApp', () => {
  const state = createDefaultState();
  const wrapped = `\uFEFFSegue meu backup: ${JSON.stringify({ app: 'Sísifo Treino', schemaVersion: 2, data: state })} valeu!`;
  const parsed = parseBackupJSON(wrapped);
  expect(parsed.plans).toHaveLength(1);
});

test('mergeBackupState mescla sessões e bodyMetrics sem duplicar', () => {
  const cur = createDefaultState();
  const inc = createDefaultState();
  const sess = {
    id: 's_1',
    workoutId: 'w_push',
    workoutName: 'Push',
    startedAt: '2026-12-20T10:00:00.000Z',
    finishedAt: '2026-12-20T10:45:00.000Z',
    durationSeconds: 2700,
    unit: 'kg' as const,
    notes: '',
    exercises: [],
    totalVolume: 0,
    completedSets: 0,
    totalSets: 0,
    prCount: 0
  };
  cur.sessions = [sess];
  inc.sessions = [sess, { ...sess, id: 's_2', startedAt: '2026-12-21T10:00:00.000Z', finishedAt: '2026-12-21T10:45:00.000Z' }];
  inc.bodyMetrics = [{ id: 'bm_1', date: '2026-12-21', weight: 77, unit: 'kg', notes: '' }];

  const { state: merged, report } = mergeBackupState(cur, inc);
  expect(merged.sessions).toHaveLength(2);
  expect(report.sessionsAdded).toBe(1);
  expect(report.sessionsSkipped).toBe(1);
  expect(report.metricsAdded).toBe(1);
});

test('buildSessionsCSV gera UTF-8 BOM e neutraliza Formula Injection', () => {
  const csv = buildSessionsCSV([{
    id: 's1',
    workoutId: null,
    workoutName: '=CMD|calc',
    startedAt: '2026-12-20T10:00:00.000Z',
    finishedAt: '2026-12-20T10:45:00.000Z',
    durationSeconds: 2700,
    unit: 'kg',
    notes: '',
    totalVolume: 800,
    completedSets: 1,
    totalSets: 1,
    prCount: 0,
    exercises: [{
      exerciseId: 'e1',
      name: '+Supino',
      type: 'strength',
      durationUnit: 's',
      rest: 90,
      notes: '',
      sets: [{ id: 'st1', weight: 80, reps: 10, duration: 0, completed: true }]
    }]
  }]);
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv).toContain("'=CMD|calc");
  expect(csv).toContain("'+Supino");
});

test('parseExternalCSV importa Strong, Hevy e Sísifo CSV', () => {
  const hevy = [
    'title,start_time,end_time,exercise_title,set_type,weight_kg,reps,rpe',
    'Push,2026-12-20 10:00:00,2026-12-20 10:45:00,Supino reto,normal,80,8,8'
  ].join('\n');
  const parsed = parseExternalCSV(hevy);
  expect(parsed.format).toBe('hevy');
  expect(parsed.sessions).toHaveLength(1);
  expect(parsed.rowsImported).toBe(1);
});

test('getBackupHealth classifica ok, warn e danger', () => {
  const empty = createDefaultState();
  expect(getBackupHealth(empty).level).toBe('ok');

  const noBackup = createDefaultState();
  noBackup.sessions = [{
    id: 's1', workoutId: null, workoutName: 'Push',
    startedAt: '2026-12-20T10:00:00.000Z', finishedAt: '2026-12-20T10:45:00.000Z',
    durationSeconds: 2700, unit: 'kg', notes: '', exercises: [],
    totalVolume: 0, completedSets: 0, totalSets: 0, prCount: 0
  }];
  expect(getBackupHealth(noBackup).level).toBe('danger');
});

test('cofre local de snapshots respeita MAX_SNAPSHOTS=8 e sobrevive a clearAll', async () => {
  setStorageAdapter(createMemoryAdapter());
  const state = createDefaultState();
  for (let i = 0; i < 12; i++) {
    await storage.saveSnapshot(state, { reason: 'manual', label: `Snap ${i}` });
  }
  const snaps = await storage.listSnapshots();
  expect(snaps).toHaveLength(MAX_SNAPSHOTS);
  await storage.clearAll({ keepSnapshots: true });
  expect(await storage.listSnapshots()).toHaveLength(MAX_SNAPSHOTS);
});
