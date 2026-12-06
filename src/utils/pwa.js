/**
 * Gerenciador PWA e Auto-Atualização:
 * - Registra Service Worker (`./sw.js`) para uso 100% offline
 * - Verifica atualizações ao abrir e ao retornar de segundo plano
 * - Notifica a UI quando uma nova versão foi baixada e permite aplicar sem perder dados
 */

const updateListeners = new Set();

const pwaState = {
  isStandaloneFile: typeof window !== 'undefined' && Boolean(window.__SISIFO_TREINO_OFFLINE_BUNDLE__),
  swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  swRegistered: false,
  updateAvailable: false,
  version: (typeof window !== 'undefined' && window.__SISIFO_TREINO_VERSION__) || '1.0.0-dev',
  builtAt: (typeof window !== 'undefined' && window.__SISIFO_TREINO_BUILT_AT__) || null,
  registration: null
};

function notifyPwaListeners() {
  for (const fn of updateListeners) {
    fn({ ...pwaState });
  }
}

export function subscribePWA(listener) {
  updateListeners.add(listener);
  listener({ ...pwaState });
  return () => updateListeners.delete(listener);
}

export function getPWAState() {
  return { ...pwaState };
}

export function applyPWAUpdate() {
  const reg = pwaState.registration;
  if (reg?.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  window.location.reload();
  return true;
}

export async function checkForPWAUpdates() {
  if (pwaState.isStandaloneFile) {
    return { status: 'standalone', message: 'Você está usando a cópia em arquivo único offline.' };
  }
  if (!navigator.onLine) {
    return { status: 'offline', message: 'Sem conexão com a internet no momento.' };
  }

  try {
    if (pwaState.registration) {
      await pwaState.registration.update();
      if (pwaState.registration.waiting) {
        pwaState.updateAvailable = true;
        notifyPwaListeners();
        return { status: 'update-available', message: 'Nova versão pronta para instalar!' };
      }
    }

    const resp = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (resp.ok) {
      const remote = await resp.json();
      if (remote.version && remote.version !== pwaState.version) {
        pwaState.updateAvailable = true;
        notifyPwaListeners();
        return { status: 'update-available', message: `Nova versão (${remote.version}) disponível!` };
      }
    }
    return { status: 'up-to-date', message: 'Seu aplicativo já está na versão mais recente.' };
  } catch {
    return { status: 'error', message: 'Não foi possível verificar atualizações agora.' };
  }
}

async function loadLocalVersionMetadata() {
  if (pwaState.isStandaloneFile) return;
  try {
    const resp = await fetch('./version.json', { cache: 'no-cache' });
    if (resp.ok) {
      const data = await resp.json();
      if (data.version) pwaState.version = data.version;
      if (data.builtAt) pwaState.builtAt = data.builtAt;
      notifyPwaListeners();
    }
  } catch {
    // Offline ou ambiente sem version.json
  }
}

export function initPWA() {
  generateAppleTouchIcon();
  loadLocalVersionMetadata();

  if (pwaState.isStandaloneFile) return;

  const canRegisterSW =
    pwaState.swSupported &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  if (!canRegisterSW) return;

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      pwaState.registration = reg;
      pwaState.swRegistered = true;

      if (reg.waiting && navigator.serviceWorker.controller) {
        pwaState.updateAvailable = true;
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            pwaState.updateAvailable = true;
            notifyPwaListeners();
          }
        });
      });

      notifyPwaListeners();

      // Verifica atualizações silenciosamente ao voltar para o app com internet
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          reg.update().catch(() => {});
        }
      });
    } catch {
      // Falha silenciosa se navegador restringir SW
    }
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function generateAppleTouchIcon() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fundo grafite + moldura cinza pedra
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 180, 180);
    ctx.fillStyle = '#141416';
    ctx.fillRect(10, 10, 160, 160);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 160, 160);

    // Encosta íngreme
    ctx.beginPath();
    ctx.moveTo(20, 155);
    ctx.lineTo(150, 52);
    ctx.lineTo(160, 62);
    ctx.lineTo(160, 155);
    ctx.closePath();
    ctx.fillStyle = '#27272a';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(20, 155);
    ctx.lineTo(150, 52);
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Rocha de Sísifo
    ctx.beginPath();
    ctx.arc(109, 62, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#d4d4d8';
    ctx.fill();

    // Figura de Sísifo empurrando a rocha
    ctx.strokeStyle = '#f4f4f5';
    ctx.fillStyle = '#f4f4f5';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(75, 78, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(72, 87);
    ctx.lineTo(60, 109);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(72, 89);
    ctx.lineTo(88, 80);
    ctx.lineTo(90, 72);
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(60, 109);
    ctx.lineTo(48, 123);
    ctx.lineTo(42, 138);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(62, 109);
    ctx.lineTo(73, 115);
    ctx.lineTo(68, 126);
    ctx.stroke();

    const appleLink = document.getElementById('apple-touch-icon-link');
    if (appleLink) appleLink.href = canvas.toDataURL('image/png');
  } catch {}
}
