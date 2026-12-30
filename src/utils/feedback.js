let audioCtx = null;
let wakeLockSentinel = null;
let wakeLockDesired = false;
let lastNativeKeepScreenOn = null;

export function hasNativeRestAlert() {
  try {
    return typeof window !== 'undefined' && typeof window.SisifoAndroid?.scheduleRestAlert === 'function';
  } catch {
    return false;
  }
}

export function playRestBeep() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes = [880, 1174.66, 1318.51];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.24, now + i * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.15);
    });
  } catch {
    // Áudio bloqueado antes de interação do usuário
  }
}

export function triggerVibration(pattern = [220, 100, 220, 100, 320]) {
  try {
    if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.vibrate === 'function') {
      const csv = Array.isArray(pattern) ? pattern.join(',') : String(pattern || 220);
      if (window.SisifoAndroid.vibrate(csv)) return true;
    }
  } catch {}

  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
      return true;
    }
  } catch {}
  return false;
}

export function triggerHaptic(style = 'light') {
  try {
    if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.haptic === 'function') {
      if (window.SisifoAndroid.haptic(style)) return true;
    }
  } catch {}

  const fallbackPatterns = {
    light: [16],
    medium: [30],
    success: [22, 55, 42],
    warning: [55, 65, 55]
  };
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(fallbackPatterns[style] || [16]);
      return true;
    }
  } catch {}
  return false;
}

export function setKeepScreenOn(enabled, { force = false } = {}) {
  const on = Boolean(enabled);
  wakeLockDesired = on;
  try {
    if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.setKeepScreenOn === 'function') {
      if (!force && lastNativeKeepScreenOn === on) return true;
      lastNativeKeepScreenOn = on;
      window.SisifoAndroid.setKeepScreenOn(on);
      return true;
    }
  } catch {}

  // Fallback web via Screen Wake Lock API (Chrome/Android moderno)
  try {
    if (typeof navigator !== 'undefined' && navigator.wakeLock?.request) {
      if (on && !wakeLockSentinel) {
        navigator.wakeLock.request('screen')
          .then((sentinel) => {
            if (!wakeLockDesired) {
              sentinel.release().catch(() => {});
              return;
            }
            wakeLockSentinel = sentinel;
            sentinel.addEventListener?.('release', () => {
              if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
            });
          })
          .catch(() => {});
      } else if (!on && wakeLockSentinel) {
        const s = wakeLockSentinel;
        wakeLockSentinel = null;
        s.release().catch(() => {});
      }
      return true;
    }
  } catch {}
  return false;
}

export function scheduleNativeRestAlert(delayMs, { label = 'Descanso', soundEnabled = true, vibrationEnabled = true } = {}) {
  const ms = Math.floor(Number(delayMs) || 0);
  if (ms < 1000) return false;
  try {
    if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.scheduleRestAlert === 'function') {
      return Boolean(window.SisifoAndroid.scheduleRestAlert(ms, String(label || 'Descanso'), Boolean(soundEnabled), Boolean(vibrationEnabled)));
    }
  } catch {}
  return false;
}

export function cancelNativeRestAlert() {
  try {
    if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.cancelRestAlert === 'function') {
      return Boolean(window.SisifoAndroid.cancelRestAlert());
    }
  } catch {}
  return false;
}
