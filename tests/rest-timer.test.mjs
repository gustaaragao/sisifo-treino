import assert from 'node:assert/strict';
import test from 'node:test';

import { RestTimerService } from '../src/services/rest-timer.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('RestTimerService persiste em localStorage e restaura contagem ativa ou pausada', () => {
  const prevStorage = globalThis.localStorage;
  const mem = createMemoryStorage();
  globalThis.localStorage = mem;

  try {
    const key = 'test_rest_timer_key';
    const t1 = new RestTimerService({ storageKey: key });
    t1.start(90, 'Descanso · Supino');
    assert.equal(t1.snapshot.active, true);
    assert.equal(t1.snapshot.totalSeconds, 90);
    assert.ok(mem.getItem(key));

    // Simula recarga da página com o timer ainda rodando
    t1.stopTickerIfIdle();
    if (t1.intervalId) clearInterval(t1.intervalId);
    const t2 = new RestTimerService({ storageKey: key });
    assert.equal(t2.snapshot.active, true);
    assert.equal(t2.snapshot.paused, false);
    assert.equal(t2.snapshot.label, 'Descanso · Supino');
    assert.ok(t2.snapshot.remainingSeconds > 0 && t2.snapshot.remainingSeconds <= 90);

    // Pausa e verifica restauração pausada
    t2.togglePause();
    assert.equal(t2.snapshot.paused, true);
    if (t2.intervalId) clearInterval(t2.intervalId);

    const t3 = new RestTimerService({ storageKey: key });
    assert.equal(t3.snapshot.active, true);
    assert.equal(t3.snapshot.paused, true);
    assert.equal(t3.snapshot.remainingSeconds, t2.snapshot.remainingSeconds);

    // Stop limpa localStorage
    t3.stop();
    assert.equal(t3.snapshot.active, false);
    assert.equal(mem.getItem(key), null);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('RestTimerService restaura como concluído se expirou recentemente e descarta se muito antigo', () => {
  const prevStorage = globalThis.localStorage;
  const mem = createMemoryStorage();
  globalThis.localStorage = mem;

  try {
    const key = 'test_rest_timer_expired';
    const now = Date.now();
    mem.setItem(key, JSON.stringify({
      active: true,
      paused: false,
      totalSeconds: 60,
      remainingSeconds: 5,
      endTime: now - 30_000,
      finished: false,
      label: 'Descanso · Remada'
    }));

    const tRecent = new RestTimerService({ storageKey: key });
    assert.equal(tRecent.snapshot.active, true);
    assert.equal(tRecent.snapshot.finished, true);
    assert.equal(tRecent.snapshot.remainingSeconds, 0);

    // Timer expirado há 30 min deve ser descartado
    mem.setItem(key, JSON.stringify({
      active: true,
      paused: false,
      totalSeconds: 60,
      remainingSeconds: 5,
      endTime: now - 30 * 60_000,
      finished: false,
      label: 'Antigo'
    }));
    const tOld = new RestTimerService({ storageKey: key });
    assert.equal(tOld.snapshot.active, false);
    assert.equal(mem.getItem(key), null);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('RestTimerService agenda e cancela notificação nativa Android (SisifoAndroid) corretamente', () => {
  const prevStorage = globalThis.localStorage;
  const prevWindow = globalThis.window;
  const mem = createMemoryStorage();
  globalThis.localStorage = mem;

  const calls = [];
  globalThis.window = {
    SisifoAndroid: {
      scheduleRestAlert: (delayMs, label, sound, vibe) => {
        calls.push({ op: 'schedule', delayMs, label, sound, vibe });
        return true;
      },
      cancelRestAlert: () => {
        calls.push({ op: 'cancel' });
        return true;
      }
    }
  };

  try {
    const timer = new RestTimerService({ storageKey: 'test_native_bridge_timer' });
    timer.start(60, 'Descanso · Agachamento');
    assert.equal(calls[calls.length - 1].op, 'schedule');
    assert.equal(calls[calls.length - 1].label, 'Descanso · Agachamento');
    assert.ok(calls[calls.length - 1].delayMs >= 58_000);

    // Pausar cancela alarme nativo
    timer.togglePause();
    assert.equal(calls[calls.length - 1].op, 'cancel');

    // Retomar reagenda alarme nativo
    timer.togglePause();
    assert.equal(calls[calls.length - 1].op, 'schedule');

    // Ajustar +15s reagenda com novo tempo
    timer.adjust(15);
    assert.equal(calls[calls.length - 1].op, 'schedule');
    assert.ok(calls[calls.length - 1].delayMs >= 70_000);

    // Stop cancela
    timer.stop();
    assert.equal(calls[calls.length - 1].op, 'cancel');
  } finally {
    globalThis.localStorage = prevStorage;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
