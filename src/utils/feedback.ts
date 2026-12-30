import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';

import { store } from '@/core/store';

export type HapticStyle = 'light' | 'medium' | 'success' | 'warning';

export function triggerHaptic(style: HapticStyle = 'light'): void {
  if (!store.state.settings.vibrationEnabled) return;
  try {
    if (style === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (style === 'warning') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else if (style === 'medium') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    try {
      Vibration.vibrate(style === 'medium' ? 30 : 15);
    } catch {}
  }
}

export function triggerVibration(pattern: number[] = [180, 80, 180]): boolean {
  try {
    Vibration.vibrate([0, ...pattern]);
    return true;
  } catch {
    return false;
  }
}

export function triggerRestAlertFeedback(): void {
  if (store.state.settings.vibrationEnabled) {
    triggerVibration([220, 100, 220, 100, 320]);
  }
  if (store.state.settings.soundEnabled) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
}
