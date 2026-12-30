let audioCtx = null;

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
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
      return true;
    }
  } catch {}
  return false;
}
