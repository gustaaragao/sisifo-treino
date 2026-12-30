import { REST_TIMER_STORAGE_KEY } from '../core/constants.js';
import { store } from '../core/store.js';
import {
  cancelNativeRestAlert,
  hasNativeRestAlert,
  playRestBeep,
  scheduleNativeRestAlert,
  triggerVibration
} from '../utils/feedback.js';

const MAX_EXPIRED_RESTORE_MS = 10 * 60 * 1000;

/**
 * Serviço dedicado ao cronômetro de descanso.
 * Usa timestamps (`Date.now()`) e persiste estado mínimo em localStorage para
 * sobreviver ao bloqueio de tela ou recarregamento da aba mobile.
 */
export class RestTimerService {
  constructor({ storageKey = REST_TIMER_STORAGE_KEY } = {}) {
    this.storageKey = storageKey;
    this.snapshot = {
      active: false,
      paused: false,
      totalSeconds: 0,
      remainingSeconds: 0,
      endTime: 0,
      finished: false,
      label: 'Descanso'
    };
    this.listeners = new Set();
    this.intervalId = null;
    this.restoreFromStorage();
  }

  saveToStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      if (!this.snapshot.active) {
        localStorage.removeItem(this.storageKey);
        return;
      }
      localStorage.setItem(this.storageKey, JSON.stringify(this.snapshot));
    } catch {}
  }

  restoreFromStorage(now = Date.now()) {
    try {
      if (typeof localStorage === 'undefined') return false;
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.active) {
        localStorage.removeItem(this.storageKey);
        return false;
      }

      if (parsed.paused) {
        const rem = Math.max(0, Math.floor(Number(parsed.remainingSeconds) || 0));
        this.snapshot = {
          active: true,
          paused: true,
          totalSeconds: Math.max(rem, Math.floor(Number(parsed.totalSeconds) || rem)),
          remainingSeconds: rem,
          endTime: 0,
          finished: rem <= 0,
          label: String(parsed.label || 'Descanso')
        };
        return true;
      }

      const endTime = Number(parsed.endTime) || 0;
      const diffMs = endTime - now;
      if (diffMs > 0) {
        const rem = Math.ceil(diffMs / 1000);
        this.snapshot = {
          active: true,
          paused: false,
          totalSeconds: Math.max(rem, Math.floor(Number(parsed.totalSeconds) || rem)),
          remainingSeconds: rem,
          endTime,
          finished: false,
          label: String(parsed.label || 'Descanso')
        };
        this.ensureTicker();
        return true;
      }

      if (Math.abs(diffMs) <= MAX_EXPIRED_RESTORE_MS) {
        this.snapshot = {
          active: true,
          paused: false,
          totalSeconds: Math.max(1, Math.floor(Number(parsed.totalSeconds) || 60)),
          remainingSeconds: 0,
          endTime,
          finished: true,
          label: String(parsed.label || 'Descanso')
        };
        return true;
      }

      localStorage.removeItem(this.storageKey);
      return false;
    } catch {
      return false;
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  ensureTicker() {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => this.tick(), 250);
  }

  stopTickerIfIdle() {
    if ((!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) && this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  syncNativeAlert() {
    if (!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) {
      cancelNativeRestAlert();
      return;
    }
    const delayMs = this.snapshot.endTime - Date.now();
    if (delayMs >= 1000) {
      const { soundEnabled, vibrationEnabled } = store.state.settings;
      scheduleNativeRestAlert(delayMs, {
        label: this.snapshot.label,
        soundEnabled,
        vibrationEnabled
      });
    } else {
      cancelNativeRestAlert();
    }
  }

  start(seconds, label = 'Descanso') {
    const fallback = store.state.settings.defaultRest || 90;
    const total = Math.max(5, Math.floor(Number(seconds) || fallback));
    this.snapshot = {
      active: true,
      paused: false,
      totalSeconds: total,
      remainingSeconds: total,
      endTime: Date.now() + total * 1000,
      finished: false,
      label
    };
    this.saveToStorage();
    this.syncNativeAlert();
    this.ensureTicker();
    this.emit();
  }

  stop() {
    this.snapshot = { ...this.snapshot, active: false, finished: false };
    this.saveToStorage();
    cancelNativeRestAlert();
    this.stopTickerIfIdle();
    this.emit();
  }

  adjust(deltaSeconds) {
    if (!this.snapshot.active) return;
    if (this.snapshot.finished) {
      if (deltaSeconds > 0) this.start(deltaSeconds, this.snapshot.label);
      return;
    }

    if (this.snapshot.paused) {
      const rem = Math.max(0, this.snapshot.remainingSeconds + deltaSeconds);
      this.snapshot = {
        ...this.snapshot,
        remainingSeconds: rem,
        totalSeconds: Math.max(this.snapshot.totalSeconds, rem)
      };
    } else {
      const endTime = Math.max(Date.now(), this.snapshot.endTime + deltaSeconds * 1000);
      const rem = Math.ceil((endTime - Date.now()) / 1000);
      this.snapshot = {
        ...this.snapshot,
        endTime,
        remainingSeconds: rem,
        totalSeconds: Math.max(this.snapshot.totalSeconds, rem)
      };
    }
    this.saveToStorage();
    this.syncNativeAlert();
    this.emit();
  }

  togglePause() {
    if (!this.snapshot.active || this.snapshot.finished) return;
    if (this.snapshot.paused) {
      this.snapshot = {
        ...this.snapshot,
        paused: false,
        endTime: Date.now() + this.snapshot.remainingSeconds * 1000
      };
      this.ensureTicker();
    } else {
      const rem = Math.max(0, Math.ceil((this.snapshot.endTime - Date.now()) / 1000));
      this.snapshot = {
        ...this.snapshot,
        paused: true,
        remainingSeconds: rem
      };
    }
    this.saveToStorage();
    this.syncNativeAlert();
    this.stopTickerIfIdle();
    this.emit();
  }

  tick() {
    if (!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) return;
    const now = Date.now();
    const diffMs = this.snapshot.endTime - now;
    const rem = Math.ceil(diffMs / 1000);
    if (rem <= 0) {
      const expiredInBackground = hasNativeRestAlert() && Math.abs(diffMs) > 2000;
      this.snapshot = { ...this.snapshot, remainingSeconds: 0, finished: true };
      this.saveToStorage();
      cancelNativeRestAlert();
      this.stopTickerIfIdle();
      this.emit();
      if (!expiredInBackground) {
        const { soundEnabled, vibrationEnabled } = store.state.settings;
        if (soundEnabled) playRestBeep();
        if (vibrationEnabled) triggerVibration();
      }
    } else if (rem !== this.snapshot.remainingSeconds) {
      this.snapshot = { ...this.snapshot, remainingSeconds: rem };
      this.emit();
    }
  }
}

export const restTimer = new RestTimerService();
