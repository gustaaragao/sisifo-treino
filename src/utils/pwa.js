/**
 * Gerenciador de ambiente do aplicativo (APK Android WebView 100% offline, cópia HTML única e navegador local):
 * - Detecta o APK Android nativo (`window.SisifoAndroid` / `appassets.androidplatform.net`) e desativa SW nele
 *   para que atualizações do APK carreguem imediatamente os novos assets embutidos sem cache obsoleto
 * - Mantém suporte local ao Service Worker em desenvolvimento/preview no navegador
 * - Nunca apaga IndexedDB nem localStorage
 */

const updateListeners = new Set();
let deferredInstallPrompt = null;
let activeCheckPromise = null;
let pendingUpdateReload = false;
let pendingNativeCheckResolver = null;
let pendingNativeCheckTimer = null;

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      window.navigator?.standalone === true
    );
  } catch {
    return false;
  }
}

function detectNativeApk() {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.SisifoAndroid?.isNativeApk === 'function' && window.SisifoAndroid.isNativeApk()) {
      return true;
    }
    if (window.location?.hostname === 'appassets.androidplatform.net') {
      return true;
    }
  } catch {}
  return false;
}

function resolveInitialVersion(isNativeApk) {
  if (typeof window !== 'undefined') {
    if (isNativeApk && typeof window.SisifoAndroid?.getVersionName === 'function') {
      try {
        const nativeVer = window.SisifoAndroid.getVersionName();
        if (nativeVer) return nativeVer;
      } catch {}
    }
    if (window.__SISIFO_TREINO_VERSION__) return window.__SISIFO_TREINO_VERSION__;
  }
  return '1.0.0-dev';
}

function computeInstallMode({ isStandaloneFile, isNativeApk, isStandalone }) {
  if (isNativeApk) return 'apk';
  if (isStandaloneFile) return 'standalone-file';
  if (isStandalone) return 'installed';
  return 'browser';
}

function detectNativeUpdater() {
  if (typeof window === 'undefined') return false;
  try {
    return typeof window.SisifoAndroid?.checkAppUpdate === 'function'
      && typeof window.SisifoAndroid?.downloadAndInstallUpdate === 'function';
  } catch {
    return false;
  }
}

const isStandaloneFileInit = typeof window !== 'undefined' && Boolean(window.__SISIFO_TREINO_OFFLINE_BUNDLE__);
const isNativeApkInit = detectNativeApk();
const canNativeUpdateInit = detectNativeUpdater();
const isStandaloneInit = detectStandalone();
const platformInit = detectPlatform();

const pwaState = {
  isStandaloneFile: isStandaloneFileInit,
  isNativeApk: isNativeApkInit,
  canNativeUpdate: canNativeUpdateInit,
  swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  swRegistered: false,
  online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  platform: platformInit,
  isIOSSafari: typeof navigator !== 'undefined' &&
    platformInit === 'ios' &&
    /safari/i.test(navigator.userAgent || '') &&
    !/crios|fxios|edgios/i.test(navigator.userAgent || ''),
  isStandalone: isStandaloneInit || isNativeApkInit,
  installMode: computeInstallMode({
    isStandaloneFile: isStandaloneFileInit,
    isNativeApk: isNativeApkInit,
    isStandalone: isStandaloneInit
  }),
  canPromptInstall: false,
  updateAvailable: false,
  updatePhase: 'idle',
  statusMessage: '',
  version: resolveInitialVersion(isNativeApkInit),
  builtAt: (typeof window !== 'undefined' && window.__SISIFO_TREINO_BUILT_AT__) || null,
  remoteVersion: null,
  remoteBuiltAt: null,
  apkDownloadUrl: null,
  apkDownloadProgress: 0,
  lastCheckedAt: null,
  registration: null
};

function notifyPwaListeners() {
  const snapshot = getPWAState();
  for (const fn of updateListeners) {
    try {
      fn(snapshot);
    } catch {}
  }
}

function setPwaState(patch) {
  Object.assign(pwaState, patch);
  notifyPwaListeners();
}

export function subscribePWA(listener) {
  updateListeners.add(listener);
  listener(getPWAState());
  return () => updateListeners.delete(listener);
}

export function getPWAState() {
  return { ...pwaState };
}

async function queryActiveWorkerVersion() {
  if (!pwaState.swSupported || !navigator.serviceWorker?.controller) return null;
  return new Promise((resolve) => {
    try {
      const channel = new MessageChannel();
      const timer = setTimeout(() => resolve(null), 1500);
      channel.port1.onmessage = (ev) => {
        clearTimeout(timer);
        resolve(ev.data?.version || null);
      };
      navigator.serviceWorker.controller.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    } catch {
      resolve(null);
    }
  });
}

async function clearAppStaticCachesOnly() {
  try {
    if (typeof caches === 'undefined') return;
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('sisifo-treino-'))
        .map((k) => caches.delete(k))
    );
  } catch {}
}

function waitForWorkerInstalled(reg, timeoutMs = 20000) {
  return new Promise((resolve) => {
    if (!reg) {
      resolve(null);
      return;
    }
    if (reg.waiting) {
      resolve(reg.waiting);
      return;
    }

    let settled = false;
    const finish = (worker) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(worker);
    };

    const timer = setTimeout(() => finish(reg.waiting || null), timeoutMs);

    const watchInstalling = (worker) => {
      if (!worker) return;
      setPwaState({
        updatePhase: 'downloading',
        statusMessage: 'Baixando nova versão para uso offline...'
      });
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') {
          finish(reg.waiting || worker);
        } else if (worker.state === 'activated') {
          finish(worker);
        } else if (worker.state === 'redundant') {
          finish(null);
        }
      });
    };

    if (reg.installing) {
      watchInstalling(reg.installing);
      return;
    }

    const onUpdateFound = () => {
      reg.removeEventListener('updatefound', onUpdateFound);
      if (reg.installing) watchInstalling(reg.installing);
    };
    reg.addEventListener('updatefound', onUpdateFound);

    // Se nenhum updatefound disparar em 1.5s, encerra espera silenciosamente
    setTimeout(() => {
      if (!reg.installing && !reg.waiting) {
        reg.removeEventListener('updatefound', onUpdateFound);
        finish(null);
      }
    }, 1500);
  });
}

function resolveNativeCheck(result) {
  if (pendingNativeCheckTimer) {
    clearTimeout(pendingNativeCheckTimer);
    pendingNativeCheckTimer = null;
  }
  const fn = pendingNativeCheckResolver;
  pendingNativeCheckResolver = null;
  if (typeof fn === 'function') fn(result);
}

export function handleNativeUpdateEvent(payload) {
  if (!payload || typeof payload !== 'object') return;
  const type = String(payload.type || '');
  const silent = Boolean(payload.silent);
  const msg = String(payload.message || '');

  if (type === 'update-available') {
    const remoteVer = String(payload.remoteVersion || '').trim() || null;
    const downloadUrl = String(payload.downloadUrl || '').trim() || null;
    setPwaState({
      updateAvailable: Boolean(downloadUrl),
      updatePhase: downloadUrl ? 'ready' : 'idle',
      remoteVersion: remoteVer,
      apkDownloadUrl: downloadUrl,
      apkDownloadProgress: 0,
      lastCheckedAt: new Date().toISOString(),
      statusMessage: msg || (remoteVer ? `Nova versão v${remoteVer} disponível.` : 'Nova versão disponível.')
    });
    resolveNativeCheck({ status: 'update-available', message: pwaState.statusMessage, version: remoteVer });
    return;
  }

  if (type === 'up-to-date') {
    setPwaState({
      updateAvailable: false,
      updatePhase: 'up-to-date',
      apkDownloadUrl: null,
      apkDownloadProgress: 0,
      lastCheckedAt: new Date().toISOString(),
      statusMessage: silent ? '' : (msg || 'Seu aplicativo já está na versão mais recente.')
    });
    resolveNativeCheck({ status: 'up-to-date', message: msg || 'Seu aplicativo já está na versão mais recente.' });
    return;
  }

  if (type === 'downloading') {
    const pct = Math.max(0, Math.min(100, Math.floor(Number(payload.progress) || 0)));
    setPwaState({
      updatePhase: 'downloading',
      apkDownloadProgress: pct,
      statusMessage: msg || `Baixando APK (${pct}%)...`
    });
    return;
  }

  if (type === 'installing') {
    setPwaState({
      updatePhase: 'applying',
      apkDownloadProgress: 100,
      statusMessage: msg || 'Abrindo instalador do Android...'
    });
    if (typeof document !== 'undefined') {
      const onReturn = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', onReturn);
        if (pwaState.updatePhase === 'applying' && pwaState.updateAvailable) {
          setPwaState({
            updatePhase: 'ready',
            apkDownloadProgress: 0,
            statusMessage: 'Instalação não concluída. Toque novamente para instalar.'
          });
        }
      };
      document.addEventListener('visibilitychange', onReturn);
    }
    return;
  }

  if (type === 'permission-required') {
    setPwaState({
      updatePhase: 'ready',
      statusMessage: msg || 'Permita instalar apps desconhecidos e volte para concluir.'
    });
    return;
  }

  if (type === 'error') {
    setPwaState({
      updatePhase: silent ? 'idle' : 'error',
      apkDownloadProgress: 0,
      statusMessage: silent ? '' : (msg || 'Não foi possível verificar atualizações agora.')
    });
    resolveNativeCheck({ status: 'error', message: msg || 'Não foi possível verificar atualizações agora.' });
  }
}

/**
 * Aplica a atualização baixada garantindo flush síncrono de estado antes do reload ou instalação.
 * Nunca toca em IndexedDB ou localStorage.
 */
export async function applyPWAUpdate() {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sisifo:before-update'));
    }
  } catch {}

  if (pwaState.isNativeApk || detectNativeUpdater()) {
    if (pwaState.apkDownloadUrl && typeof window !== 'undefined' && typeof window.SisifoAndroid?.downloadAndInstallUpdate === 'function') {
      setPwaState({
        updatePhase: 'downloading',
        apkDownloadProgress: 0,
        statusMessage: 'Iniciando download do APK...'
      });
      window.SisifoAndroid.downloadAndInstallUpdate(pwaState.apkDownloadUrl, pwaState.remoteVersion || '');
      return true;
    }
    return false;
  }

  setPwaState({
    updatePhase: 'applying',
    statusMessage: 'Aplicando atualização e recarregando...'
  });

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('sisifo_just_updated', pwaState.remoteVersion || pwaState.version || '1');
    }
  } catch {}

  pendingUpdateReload = true;

  const reg = pwaState.registration || (pwaState.swSupported ? await navigator.serviceWorker.getRegistration('./').catch(() => null) : null);

  if (reg?.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(async () => {
      if (!pendingUpdateReload) return;
      await clearAppStaticCachesOnly();
      window.location.reload();
    }, 4000);
    return true;
  }

  await clearAppStaticCachesOnly();
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
  return true;
}

/**
 * Busca atualizações de forma determinística (APK nativo via GitHub Releases ou SW local).
 */
export async function checkForPWAUpdates({ autoApply = false, silent = false } = {}) {
  const canNative = detectNativeUpdater();
  if (pwaState.isNativeApk || canNative) {
    if (!canNative) {
      return { status: 'apk', message: 'Atualize instalando o novo arquivo .apk gerado nas GitHub Releases.' };
    }
    if (pwaState.updatePhase === 'downloading' || pwaState.updatePhase === 'applying') {
      return { status: 'busy', message: 'Atualização já em andamento.' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (!silent) {
        setPwaState({
          online: false,
          updatePhase: 'offline',
          statusMessage: 'Sem conexão com a internet no momento.'
        });
      }
      return { status: 'offline', message: 'Sem conexão com a internet no momento.' };
    }

    if (!silent) {
      setPwaState({
        online: true,
        canNativeUpdate: true,
        updatePhase: 'checking',
        statusMessage: 'Consultando nova release no GitHub...'
      });
    }

    if (pendingNativeCheckResolver) {
      resolveNativeCheck({ status: 'superseded', message: '' });
    }

    return new Promise((resolve) => {
      pendingNativeCheckResolver = (res) => {
        if (autoApply && res?.status === 'update-available') {
          applyPWAUpdate();
        }
        resolve(res);
      };
      pendingNativeCheckTimer = setTimeout(() => {
        resolveNativeCheck({ status: 'error', message: 'Tempo esgotado ao verificar atualizações.' });
      }, 20000);

      try {
        window.SisifoAndroid.checkAppUpdate(Boolean(silent));
      } catch {
        resolveNativeCheck({ status: 'error', message: 'Não foi possível acionar o verificador nativo.' });
      }
    });
  }

  if (pwaState.isStandaloneFile) {
    return { status: 'standalone', message: 'Você está usando a cópia em arquivo único offline.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setPwaState({
      online: false,
      updatePhase: 'offline',
      statusMessage: 'Sem conexão com a internet no momento.'
    });
    return { status: 'offline', message: 'Sem conexão com a internet no momento.' };
  }

  if (activeCheckPromise) return activeCheckPromise;

  activeCheckPromise = (async () => {
    setPwaState({
      online: true,
      updatePhase: 'checking',
      statusMessage: 'Buscando alterações no servidor...'
    });

    try {
      let reg = pwaState.registration;
      if (!reg && pwaState.swSupported) {
        reg = await navigator.serviceWorker.getRegistration('./').catch(() => null);
        if (!reg && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
          reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => null);
        }
        if (reg) {
          pwaState.registration = reg;
          pwaState.swRegistered = true;
        }
      }

      // Consulta version.json remoto (sem cache) em paralelo com reg.update()
      const remotePromise = fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      const swUpdatePromise = reg ? reg.update().catch(() => null) : Promise.resolve(null);
      const [remote] = await Promise.all([remotePromise, swUpdatePromise]);

      if (remote?.version) pwaState.remoteVersion = remote.version;
      if (remote?.builtAt) pwaState.remoteBuiltAt = remote.builtAt;
      pwaState.lastCheckedAt = new Date().toISOString();

      const hasRemoteDiff = Boolean(remote?.version && remote.version !== pwaState.version);

      // Se já houver worker esperando ou instalando, aguarda conclusão do precache
      let readyWorker = null;
      if (reg) {
        if (reg.waiting) {
          readyWorker = reg.waiting;
        } else if (reg.installing || hasRemoteDiff) {
          readyWorker = await waitForWorkerInstalled(reg, hasRemoteDiff ? 20000 : 10000);
          // Retry único se servidor anunciou versão nova mas SW ainda não havia detectado
          if (!readyWorker && hasRemoteDiff) {
            await new Promise((r) => setTimeout(r, 700));
            await reg.update().catch(() => {});
            readyWorker = await waitForWorkerInstalled(reg, 10000);
          }
        }
      }

      if (readyWorker || hasRemoteDiff) {
        const labelVer = remote?.version ? ` (${remote.version})` : '';
        setPwaState({
          updateAvailable: true,
          updatePhase: 'ready',
          statusMessage: `Nova versão${labelVer} pronta para instalar!`
        });
        if (autoApply) {
          await applyPWAUpdate();
          return { status: 'applying', message: `Aplicando nova versão${labelVer}...` };
        }
        return { status: 'update-available', message: `Nova versão${labelVer} pronta para instalar!` };
      }

      setPwaState({
        updateAvailable: false,
        updatePhase: 'up-to-date',
        statusMessage: 'Seu aplicativo já está na versão mais recente.'
      });
      return { status: 'up-to-date', message: 'Seu aplicativo já está na versão mais recente.' };
    } catch {
      setPwaState({
        updatePhase: 'error',
        statusMessage: 'Não foi possível verificar atualizações agora.'
      });
      return { status: 'error', message: 'Não foi possível verificar atualizações agora.' };
    } finally {
      activeCheckPromise = null;
    }
  })();

  return activeCheckPromise;
}

export async function promptPWAInstall() {
  if (!deferredInstallPrompt) {
    return { outcome: 'unavailable' };
  }
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  setPwaState({ canPromptInstall: false });
  try {
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === 'accepted') {
      setPwaState({
        isStandalone: true,
        installMode: pwaState.isNativeApk ? 'apk' : 'installed'
      });
    }
    return { outcome: choice?.outcome || 'dismissed' };
  } catch {
    return { outcome: 'error' };
  }
}

export function initPWA() {
  generateAppleTouchIcon();

  if (typeof window !== 'undefined') {
    window.__sisifoOnNativeUpdateEvent = handleNativeUpdateEvent;

    window.addEventListener('online', () => {
      setPwaState({
        online: true,
        updatePhase: pwaState.updatePhase === 'offline' ? 'idle' : pwaState.updatePhase
      });
    });
    window.addEventListener('offline', () => {
      setPwaState({ online: false });
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      setPwaState({ canPromptInstall: true });
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      setPwaState({
        canPromptInstall: false,
        isStandalone: true,
        installMode: pwaState.isNativeApk ? 'apk' : 'installed'
      });
    });
  }

  if (pwaState.isNativeApk && detectNativeUpdater()) {
    setPwaState({ canNativeUpdate: true });
    // Checagem silenciosa em segundo plano ao abrir o APK com internet (sem alertas se offline)
    setTimeout(() => {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        checkForPWAUpdates({ silent: true }).catch(() => {});
      }
    }, 2500);
    return;
  }

  if (pwaState.isStandaloneFile || pwaState.isNativeApk) return;

  const canRegisterSW =
    pwaState.swSupported &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  if (!canRegisterSW) return;

  // Só recarrega em controllerchange se já havia um controller anterior (evita reload espúrio na 1ª visita)
  const hadInitialController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadInitialController && !pendingUpdateReload) return;
    if (refreshing) return;
    refreshing = true;
    pendingUpdateReload = false;
    window.location.reload();
  });

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      pwaState.registration = reg;
      pwaState.swRegistered = true;

      // Se window.__SISIFO_TREINO_VERSION__ não foi injetada (ex.: dev local), lê do SW ativo
      if (!window.__SISIFO_TREINO_VERSION__) {
        const activeVer = await queryActiveWorkerVersion();
        if (activeVer) pwaState.version = activeVer;
      }

      if (reg.waiting && navigator.serviceWorker.controller) {
        pwaState.updateAvailable = true;
        pwaState.updatePhase = 'ready';
        pwaState.statusMessage = 'Nova versão pronta para instalar!';
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            setPwaState({
              updateAvailable: true,
              updatePhase: 'ready',
              statusMessage: 'Nova versão pronta para instalar!'
            });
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
    const appleLink = document.getElementById('apple-touch-icon-link');
    // Se já aponta para PNG estático real, não precisa gerar via canvas
    if (appleLink && appleLink.getAttribute('href')?.endsWith('.png')) return;

    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 180, 180);
    ctx.fillStyle = '#141416';
    ctx.fillRect(10, 10, 160, 160);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 160, 160);

    ctx.beginPath();
    ctx.moveTo(20, 155);
    ctx.lineTo(150, 52);
    ctx.lineTo(160, 62);
    ctx.lineTo(160, 155);
    ctx.closePath();
    ctx.fillStyle = '#27272a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(109, 62, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#d4d4d8';
    ctx.fill();

    if (appleLink) appleLink.href = canvas.toDataURL('image/png');
  } catch {}
}
