import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { REST_TIMER_STORAGE_KEY } from '@/core/constants';
import { storage } from '@/core/storage';
import { store } from '@/core/store';
import type { RestTimerSnapshot } from '@/types/models';
import { triggerRestAlertFeedback } from '@/utils/feedback';

const MAX_EXPIRED_RESTORE_MS = 10 * 60 * 1000;
const REST_CHANNEL_ID = 'sisifo_rest_alert';

interface InternalRestState extends RestTimerSnapshot {
  endTime: number;
}

type RestListener = (snapshot: RestTimerSnapshot) => void;

export class RestTimerService {
  private snapshot: InternalRestState = {
    active: false,
    paused: false,
    totalSeconds: 0,
    remainingSeconds: 0,
    endTime: 0,
    finished: false,
    label: 'Descanso'
  };
  private listeners = new Set<RestListener>();
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private scheduledNotificationId: string | null = null;
  private channelsReady = false;

  async ensureChannels(): Promise<void> {
    if (this.channelsReady || Platform.OS !== 'android') return;
    try {
      await Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
        name: 'Descanso do treino',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 220, 100, 220, 100, 320],
        lightColor: '#d4d4d8'
      });
      this.channelsReady = true;
    } catch {}
  }

  private async requestNotificationPermissionIfNeeded(): Promise<boolean> {
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === 'granted') return true;
      const requested = await Notifications.requestPermissionsAsync();
      return requested.status === 'granted';
    } catch {
      return false;
    }
  }

  private async cancelScheduledNotification(): Promise<void> {
    const id = this.scheduledNotificationId;
    this.scheduledNotificationId = null;
    if (id) {
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
    }
  }

  private async syncNativeNotification(): Promise<void> {
    await this.cancelScheduledNotification();
    if (!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) return;
    const delaySec = Math.floor((this.snapshot.endTime - Date.now()) / 1000);
    if (delaySec < 1) return;
    await this.ensureChannels();
    const granted = await this.requestNotificationPermissionIfNeeded();
    if (!granted) return;

    try {
      const { soundEnabled } = store.state.settings;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Descanso concluído!',
          body: `${this.snapshot.label} · Bora para a próxima série`,
          sound: soundEnabled ? 'default' : undefined,
          priority: Notifications.AndroidNotificationPriority?.HIGH
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: delaySec,
          channelId: REST_CHANNEL_ID
        }
      });
      this.scheduledNotificationId = id;
    } catch {}
  }

  private async saveToStorage(): Promise<void> {
    if (!this.snapshot.active) {
      await storage.removeRawItem(REST_TIMER_STORAGE_KEY);
      return;
    }
    await storage.setRawItem(REST_TIMER_STORAGE_KEY, JSON.stringify(this.snapshot));
  }

  async restoreFromStorage(now = Date.now()): Promise<boolean> {
    try {
      const raw = await storage.getRawItem(REST_TIMER_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<InternalRestState>;
      if (!parsed || !parsed.active) {
        await storage.removeRawItem(REST_TIMER_STORAGE_KEY);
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
        this.emit();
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
        this.emit();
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
        this.emit();
        return true;
      }

      await storage.removeRawItem(REST_TIMER_STORAGE_KEY);
      return false;
    } catch {
      return false;
    }
  }

  getSnapshot(): RestTimerSnapshot {
    const { endTime: _end, ...pub } = this.snapshot;
    return pub;
  }

  subscribe(listener: RestListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private ensureTicker(): void {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => this.tick(), 250);
  }

  private stopTickerIfIdle(): void {
    if ((!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) && this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  start(seconds: number, label = 'Descanso'): void {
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
    void this.saveToStorage();
    void this.syncNativeNotification();
    this.ensureTicker();
    this.emit();
  }

  stop(): void {
    this.snapshot = { ...this.snapshot, active: false, finished: false };
    void this.saveToStorage();
    void this.cancelScheduledNotification();
    this.stopTickerIfIdle();
    this.emit();
  }

  adjust(deltaSeconds: number): void {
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
    void this.saveToStorage();
    void this.syncNativeNotification();
    this.emit();
  }

  togglePause(): void {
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
    void this.saveToStorage();
    void this.syncNativeNotification();
    this.stopTickerIfIdle();
    this.emit();
  }

  tick(): void {
    if (!this.snapshot.active || this.snapshot.paused || this.snapshot.finished) return;
    const diffMs = this.snapshot.endTime - Date.now();
    const rem = Math.ceil(diffMs / 1000);
    if (rem <= 0) {
      this.snapshot = { ...this.snapshot, remainingSeconds: 0, finished: true };
      void this.saveToStorage();
      void this.cancelScheduledNotification();
      this.stopTickerIfIdle();
      this.emit();
      triggerRestAlertFeedback();
    } else if (rem !== this.snapshot.remainingSeconds) {
      this.snapshot = { ...this.snapshot, remainingSeconds: rem };
      this.emit();
    }
  }
}

export const restTimer = new RestTimerService();
