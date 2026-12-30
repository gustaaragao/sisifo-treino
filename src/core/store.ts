import { useSyncExternalStore } from 'react';

import { LEGACY_MIGRATION_PENDING_DEFAULT_KEY, TABS } from '@/core/constants';
import {
  buildLibraryFromWorkouts,
  createDefaultPlan,
  createDefaultRestDays,
  createDefaultState,
  DEFAULT_PLAN_ID,
  DEFAULT_PLAN_NAME,
  isUntouchedLegacyDefaultPlan,
  STATE_SCHEMA_VERSION
} from '@/core/default-data';
import { runLegacyWebViewMigrationIfNeeded } from '@/core/legacy-migration';
import { storage } from '@/core/storage';
import type {
  AppState,
  AppUIState,
  ExerciseLibraryItem,
  Plan,
  Workout
} from '@/types/models';

export function normalizeState(raw: Partial<AppState> | null | undefined): AppState {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;

  const rawVersion = Number(raw.version) || 1;
  let plans: Plan[] = Array.isArray(raw.plans) && raw.plans.length > 0 ? [...raw.plans] : def.plans;
  let activePlanId = raw.activePlanId || def.activePlanId;

  // Migração única v1 -> v2: garante a ficha padrão PPL + Upper/Lower 5x (Low Volume)
  // sem perder histórico nem fichas customizadas.
  if (rawVersion < STATE_SCHEMA_VERSION) {
    const hasNewDefault = plans.some(
      (p) => p && (p.id === DEFAULT_PLAN_ID || (p.name || '').trim() === DEFAULT_PLAN_NAME)
    );
    if (!hasNewDefault) {
      const nextDefaultPlan = createDefaultPlan();
      const untouchedLegacyIdx = plans.findIndex((p) => isUntouchedLegacyDefaultPlan(p));
      if (untouchedLegacyIdx >= 0) {
        plans[untouchedLegacyIdx] = nextDefaultPlan;
      } else {
        plans = [nextDefaultPlan, ...plans];
      }
      activePlanId = DEFAULT_PLAN_ID;
    } else {
      plans = plans.map((p) =>
        p && (p.id === DEFAULT_PLAN_ID || (p.name || '').trim() === DEFAULT_PLAN_NAME) && !p.restDays
          ? { ...p, restDays: createDefaultRestDays() }
          : p
      );
    }
  }

  const sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
  const rawSettings = raw.settings;
  const hasExplicitOnboarding = typeof rawSettings?.onboardingCompleted === 'boolean';

  const merged: AppState = {
    version: STATE_SCHEMA_VERSION,
    activePlanId,
    plans,
    exerciseLibrary: Array.isArray(raw.exerciseLibrary) ? raw.exerciseLibrary : [],
    sessions,
    bodyMetrics: Array.isArray(raw.bodyMetrics)
      ? raw.bodyMetrics
        .filter((m) => Boolean(m && typeof m === 'object' && m.date))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      : [],
    activeSession: raw.activeSession || null,
    settings: {
      ...def.settings,
      ...(rawSettings || {}),
      onboardingCompleted: hasExplicitOnboarding
        ? Boolean(rawSettings?.onboardingCompleted)
        : sessions.length > 0
    }
  };

  if (!merged.plans.some((p) => p.id === merged.activePlanId)) {
    merged.activePlanId = merged.plans[0].id;
  }

  const allWorkouts = merged.plans.flatMap((p) => p.workouts || []);
  merged.exerciseLibrary = buildLibraryFromWorkouts(allWorkouts, merged.exerciseLibrary);
  return merged;
}

export type StoreListener = (snapshot: { state: AppState; ui: AppUIState; reason: string; version: number }) => void;

export interface StoreSnapshot {
  state: AppState;
  ui: AppUIState;
  version: number;
  initialized: boolean;
}

class AppStore {
  state: AppState = createDefaultState();
  ui: AppUIState = {
    tab: TABS.HOME,
    historySubTab: 'sessions',
    selectedProgressExercise: '',
    progressRange: 'all',
    historySearch: '',
    historyDateFilter: '',
    calendarMonthOffset: 0,
    prMuscleFilter: 'all',
    weekOffset: 0,
    editingWorkoutId: null,
    musclePeriod: 'week',
    muscleMode: 'effective',
    selectedMuscleId: '',
    changelogCategory: 'all',
    changelogSearch: ''
  };
  initialized = false;
  migratedFromLegacy = false;
  private versionCounter = 0;
  private snapshotCache: StoreSnapshot;
  private listeners = new Set<StoreListener>();
  private externalListeners = new Set<() => void>();

  constructor() {
    this.snapshotCache = {
      state: this.state,
      ui: this.ui,
      version: this.versionCounter,
      initialized: this.initialized
    };
  }

  async init(): Promise<void> {
    let migrationError = false;
    await runLegacyWebViewMigrationIfNeeded(normalizeState).then((res) => {
      if (res.migrated) {
        this.migratedFromLegacy = true;
      } else if (res.source === 'error') {
        migrationError = true;
      }
    }).catch(() => {
      migrationError = true;
    });

    const loaded = await storage.load();
    if (loaded) {
      const needsMigration = (Number(loaded.version) || 1) < STATE_SCHEMA_VERSION;
      if (needsMigration) {
        await storage.saveSnapshot(normalizeState(loaded), {
          reason: 'before_migration',
          label: 'Antes de atualizar ficha padrão'
        }).catch(() => {});
      }
      this.state = normalizeState(loaded);
      if (needsMigration) {
        await storage.save(this.state);
      }
    } else {
      this.state = createDefaultState();
      if (migrationError) {
        await storage.setRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY, '1');
      }
      await storage.save(this.state);
    }
    this.initialized = true;
    this.notify('init');
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeExternal = (listener: () => void): (() => void) => {
    this.externalListeners.add(listener);
    return () => {
      this.externalListeners.delete(listener);
    };
  };

  getSnapshot = (): StoreSnapshot => this.snapshotCache;

  notify(reason = 'state'): void {
    this.versionCounter += 1;
    this.snapshotCache = {
      state: this.state,
      ui: this.ui,
      version: this.versionCounter,
      initialized: this.initialized
    };
    for (const listener of this.listeners) {
      listener({ state: this.state, ui: this.ui, reason, version: this.versionCounter });
    }
    for (const ext of this.externalListeners) {
      ext();
    }
  }

  persist({ render = true, reason = 'state' }: { render?: boolean; reason?: string } = {}): void {
    if (reason !== 'background' && reason !== 'onboarding') {
      void storage.removeRawItem(LEGACY_MIGRATION_PENDING_DEFAULT_KEY);
    }
    void storage.save(this.state);
    if (render) this.notify(reason);
    else this.notify('meta');
  }

  setState(nextState: Partial<AppState>, { render = true }: { render?: boolean } = {}): void {
    this.state = normalizeState(nextState);
    this.persist({ render, reason: 'replace' });
  }

  setUI(patch: Partial<AppUIState>, { render = true }: { render?: boolean } = {}): void {
    Object.assign(this.ui, patch);
    if (render) this.notify('ui');
  }

  getActivePlan(): Plan {
    return this.state.plans.find((p) => p.id === this.state.activePlanId) || this.state.plans[0];
  }

  getWorkouts(): Workout[] {
    const plan = this.getActivePlan();
    return plan ? plan.workouts : [];
  }

  registerExerciseInLibrary(ex: Partial<ExerciseLibraryItem> & { name?: string; rest?: number }): void {
    const name = (ex.name || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    const idx = this.state.exerciseLibrary.findIndex((item) => item.name.toLowerCase() === key);
    const prev = idx >= 0 ? this.state.exerciseLibrary[idx] : undefined;
    const entry: ExerciseLibraryItem = {
      ...(prev || {}),
      name,
      type: ex.type === 'timed' ? 'timed' : 'strength',
      durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
      defaultRest: Number(ex.rest ?? ex.defaultRest) || prev?.defaultRest || this.state.settings.defaultRest || 90
    };
    if (ex.catalogId) entry.catalogId = ex.catalogId;
    if (ex.primaryMuscle) entry.primaryMuscle = ex.primaryMuscle;
    if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
      entry.secondaryMuscles = [...ex.secondaryMuscles];
    }
    if (ex.equipment) entry.equipment = ex.equipment;
    if (typeof ex.pinnedNote === 'string') {
      const cleaned = ex.pinnedNote.trim();
      if (cleaned) entry.pinnedNote = cleaned;
      else delete entry.pinnedNote;
    }

    if (idx >= 0) {
      this.state.exerciseLibrary[idx] = entry;
    } else {
      this.state.exerciseLibrary.push(entry);
      this.state.exerciseLibrary.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
  }

  getExercisePinnedNote(exerciseName: string): string {
    const key = (exerciseName || '').trim().toLowerCase();
    if (!key) return '';
    const item = this.state.exerciseLibrary.find((entry) => (entry.name || '').trim().toLowerCase() === key);
    return item?.pinnedNote || '';
  }

  setExercisePinnedNote(
    exerciseOrName: string | (Partial<ExerciseLibraryItem> & { name: string }),
    noteText: string
  ): string {
    const ex = typeof exerciseOrName === 'string' ? { name: exerciseOrName } : exerciseOrName;
    const name = (ex.name || '').trim();
    if (!name) return '';
    const cleaned = String(noteText || '').trim();
    this.registerExerciseInLibrary({ ...ex, name, pinnedNote: cleaned });
    this.persist({ render: true });
    return cleaned;
  }

  async resetAll(): Promise<void> {
    await storage.saveSnapshot(this.state, {
      reason: 'before_wipe',
      label: 'Antes de apagar tudo'
    }).catch(() => {});
    await storage.clearAll({ keepSnapshots: true });
    this.state = createDefaultState();
    this.ui.editingWorkoutId = null;
    this.ui.selectedProgressExercise = '';
    this.ui.tab = TABS.HOME;
    this.persist({ render: true, reason: 'reset' });
  }
}

export const store = new AppStore();

export function useAppStore(): StoreSnapshot {
  return useSyncExternalStore(store.subscribeExternal, store.getSnapshot, store.getSnapshot);
}
