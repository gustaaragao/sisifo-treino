import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

import type { AppUpdateState } from '@/types/models';

export interface NativeUpdaterEvent {
  type: 'update-available' | 'up-to-date' | 'downloading' | 'installing' | 'permission-required' | 'error';
  silent?: boolean;
  currentVersion?: string;
  remoteVersion?: string;
  downloadUrl?: string;
  releaseUrl?: string;
  sizeBytes?: number;
  progress?: number;
  message?: string;
}

export interface SisifoUpdaterBridge {
  isSupported(): boolean;
  getVersionName(): string;
  getVersionCode(): number;
  checkForUpdate(silent: boolean): void;
  downloadAndInstallUpdate(downloadUrl: string, remoteVersion: string): void;
}

function getNativeUpdater(): SisifoUpdaterBridge | null {
  if (Platform.OS !== 'android') return null;
  const mod = NativeModules.SisifoUpdater as SisifoUpdaterBridge | undefined;
  return mod && typeof mod.checkForUpdate === 'function' ? mod : null;
}

function resolveInitialVersion(): { version: string; versionCode: number } {
  const native = getNativeUpdater();
  if (native) {
    try {
      return {
        version: String(native.getVersionName() || Constants.expoConfig?.version || '2.0.0'),
        versionCode: Number(native.getVersionCode() || Constants.expoConfig?.android?.versionCode || 20000)
      };
    } catch {}
  }
  return {
    version: String(Constants.expoConfig?.version || '2.0.0'),
    versionCode: Number(Constants.expoConfig?.android?.versionCode || Constants.expoConfig?.ios?.buildNumber || 20000)
  };
}

let state: AppUpdateState = {
  supported: Boolean(getNativeUpdater()),
  currentVersion: resolveInitialVersion().version,
  currentVersionCode: resolveInitialVersion().versionCode,
  remoteVersion: '',
  downloadUrl: '',
  releaseUrl: '',
  sizeBytes: 0,
  updateAvailable: false,
  updatePhase: 'idle',
  downloadProgress: 0,
  statusMessage: ''
};

const listeners = new Set<() => void>();
let emitterSub: { remove(): void } | null = null;
let autoCheckTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;

function emit(): void {
  state = { ...state };
  for (const listener of listeners) listener();
}

export function handleNativeUpdateEvent(event: NativeUpdaterEvent): void {
  if (!event || !event.type) return;

  switch (event.type) {
    case 'update-available':
      state = {
        ...state,
        remoteVersion: event.remoteVersion || state.remoteVersion,
        downloadUrl: event.downloadUrl || state.downloadUrl,
        releaseUrl: event.releaseUrl || state.releaseUrl,
        sizeBytes: Number(event.sizeBytes) || 0,
        updateAvailable: true,
        updatePhase: 'ready',
        downloadProgress: 0,
        statusMessage: event.message || `Nova versão v${event.remoteVersion || ''} disponível.`
      };
      break;
    case 'up-to-date':
      state = {
        ...state,
        updateAvailable: false,
        updatePhase: 'up-to-date',
        downloadProgress: 0,
        statusMessage: event.silent ? '' : (event.message || 'Seu aplicativo já está na versão mais recente.')
      };
      break;
    case 'downloading':
      state = {
        ...state,
        updatePhase: 'downloading',
        downloadProgress: Math.max(0, Math.min(100, Number(event.progress) || 0)),
        statusMessage: event.message || 'Baixando atualização...'
      };
      break;
    case 'installing':
    case 'permission-required':
      state = {
        ...state,
        updatePhase: 'applying',
        downloadProgress: 100,
        statusMessage: event.message || 'Abrindo instalador do Android...'
      };
      break;
    case 'error':
      state = {
        ...state,
        updatePhase: state.updateAvailable ? 'ready' : 'error',
        downloadProgress: 0,
        statusMessage: event.silent ? '' : (event.message || 'Não foi possível verificar atualizações.')
      };
      break;
  }
  emit();
}

export function initAppUpdater(): () => void {
  if (initialized) return () => {};
  initialized = true;
  const native = getNativeUpdater();
  const info = resolveInitialVersion();
  state = {
    ...state,
    supported: Boolean(native),
    currentVersion: info.version,
    currentVersionCode: info.versionCode
  };
  emit();

  if (native && NativeModules.SisifoUpdater) {
    try {
      const emitter = new NativeEventEmitter(NativeModules.SisifoUpdater);
      emitterSub = emitter.addListener('sisifoUpdateEvent', handleNativeUpdateEvent);
    } catch {}
    autoCheckTimer = setTimeout(() => {
      checkForAppUpdates({ silent: true });
    }, 2500);
  }

  return () => {
    if (autoCheckTimer) {
      clearTimeout(autoCheckTimer);
      autoCheckTimer = null;
    }
    if (emitterSub) {
      emitterSub.remove();
      emitterSub = null;
    }
    initialized = false;
  };
}

export function checkForAppUpdates({ silent = false }: { silent?: boolean } = {}): boolean {
  const native = getNativeUpdater();
  if (!native) return false;
  if (!silent) {
    state = { ...state, updatePhase: 'checking', statusMessage: 'Verificando atualizações...' };
    emit();
  }
  try {
    native.checkForUpdate(silent);
    return true;
  } catch {
    if (!silent) {
      state = { ...state, updatePhase: 'error', statusMessage: 'Falha ao iniciar verificação de atualização.' };
      emit();
    }
    return false;
  }
}

export function applyAppUpdate(): boolean {
  const native = getNativeUpdater();
  if (!native || !state.downloadUrl) return false;
  state = { ...state, updatePhase: 'downloading', downloadProgress: 0, statusMessage: 'Baixando APK...' };
  emit();
  try {
    native.downloadAndInstallUpdate(state.downloadUrl, state.remoteVersion);
    return true;
  } catch {
    state = { ...state, updatePhase: 'ready', statusMessage: 'Erro ao iniciar download da atualização.' };
    emit();
    return false;
  }
}

export function getAppUpdateState(): AppUpdateState {
  return state;
}

export function subscribeAppUpdater(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppUpdater(): AppUpdateState {
  return useSyncExternalStore(subscribeAppUpdater, () => state, () => state);
}

export function __resetAppUpdaterForTests(overrides: Partial<AppUpdateState> = {}): void {
  state = {
    supported: false,
    currentVersion: '2.0.0',
    currentVersionCode: 20000,
    remoteVersion: '',
    downloadUrl: '',
    releaseUrl: '',
    sizeBytes: 0,
    updateAvailable: false,
    updatePhase: 'idle',
    downloadProgress: 0,
    statusMessage: '',
    ...overrides
  };
  emit();
}
