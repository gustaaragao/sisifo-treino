import { REST_TIMER_STORAGE_KEY } from '@/core/constants';
import { setStorageAdapter, storage } from '@/core/storage';
import { RestTimerService } from '@/services/rest-timer';

beforeEach(() => {
  const map = new Map<string, string>();
  setStorageAdapter({
    async getItem(k) { return map.get(k) ?? null; },
    async setItem(k, v) { map.set(k, v); },
    async removeItem(k) { map.delete(k); }
  });
});

test('RestTimerService inicia, pausa, ajusta, para e restaura do storage', async () => {
  const svc = new RestTimerService();
  svc.start(60, 'Supino');
  expect(svc.getSnapshot().active).toBe(true);
  expect(svc.getSnapshot().remainingSeconds).toBe(60);

  svc.adjust(15);
  expect(svc.getSnapshot().remainingSeconds).toBeGreaterThanOrEqual(74);

  svc.togglePause();
  expect(svc.getSnapshot().paused).toBe(true);

  await new Promise((r) => setTimeout(r, 10));
  const svc2 = new RestTimerService();
  expect(await svc2.restoreFromStorage()).toBe(true);
  expect(svc2.getSnapshot().paused).toBe(true);

  svc.stop();
  svc2.stop();
  await new Promise((r) => setTimeout(r, 10));
  expect(await storage.getRawItem(REST_TIMER_STORAGE_KEY)).toBeNull();
});

test('RestTimerService restaura como concluído se expirou recentemente e descarta se muito antigo', async () => {
  const now = Date.now();
  await storage.setRawItem(REST_TIMER_STORAGE_KEY, JSON.stringify({
    active: true, paused: false, totalSeconds: 60, remainingSeconds: 0, endTime: now - 5000, finished: false, label: 'Teste'
  }));
  const svc = new RestTimerService();
  expect(await svc.restoreFromStorage(now)).toBe(true);
  expect(svc.getSnapshot().finished).toBe(true);

  await storage.setRawItem(REST_TIMER_STORAGE_KEY, JSON.stringify({
    active: true, paused: false, totalSeconds: 60, remainingSeconds: 0, endTime: now - 20 * 60 * 1000, finished: false, label: 'Antigo'
  }));
  expect(await svc.restoreFromStorage(now)).toBe(false);
});
