import { TABS } from './constants.js';
import {
  buildLibraryFromWorkouts,
  createDefaultPlan,
  createDefaultRestDays,
  createDefaultState,
  DEFAULT_PLAN_ID,
  DEFAULT_PLAN_NAME,
  isUntouchedLegacyDefaultPlan,
  STATE_SCHEMA_VERSION
} from './default-data.js';
import { storage } from './storage.js';

export function normalizeState(raw) {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;

  const rawVersion = Number(raw.version) || 1;
  let plans = Array.isArray(raw.plans) && raw.plans.length > 0 ? [...raw.plans] : def.plans;
  let activePlanId = raw.activePlanId || def.activePlanId;

  // Migração única v1 -> v2: garante a ficha padrão PPL + Upper/Lower 5x (Low Volume)
  // para usuários com estado salvo anterior sem perder histórico nem fichas customizadas.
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

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
  const mergedSettings = {
    ...def.settings,
    ...rawSettings
  };
  if (rawSettings.onboardingCompleted === undefined) {
    mergedSettings.onboardingCompleted = sessions.length > 0;
  } else {
    mergedSettings.onboardingCompleted = Boolean(rawSettings.onboardingCompleted);
  }

  const merged = {
    version: STATE_SCHEMA_VERSION,
    activePlanId,
    plans,
    exerciseLibrary: Array.isArray(raw.exerciseLibrary) ? raw.exerciseLibrary : [],
    sessions,
    bodyMetrics: Array.isArray(raw.bodyMetrics)
      ? raw.bodyMetrics
        .filter((m) => m && typeof m === 'object' && m.date)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      : [],
    activeSession: raw.activeSession || null,
    settings: mergedSettings
  };

  if (!merged.plans.some((p) => p.id === merged.activePlanId)) {
    merged.activePlanId = merged.plans[0].id;
  }

  const allWorkouts = merged.plans.flatMap((p) => p.workouts || []);
  merged.exerciseLibrary = buildLibraryFromWorkouts(allWorkouts, merged.exerciseLibrary);
  return merged;
}

/**
 * Store central reativo (Pub/Sub):
 * - Mantém estado persistido (`state`) separado do estado de navegação/UI (`ui`)
 * - Permite mutações silenciosas (ex.: digitação em input sem destruir foco) ou com re-render
 */
class AppStore {
  constructor() {
    this.state = createDefaultState();
    this.ui = {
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
      previousTab: TABS.SETTINGS,
      changelogCategory: 'all',
      changelogSearch: ''
    };
    this.listeners = new Set();
  }

  async init() {
    const loaded = await storage.load();
    if (loaded) {
      const needsMigration = (Number(loaded.version) || 1) < STATE_SCHEMA_VERSION;
      if (needsMigration) {
        await storage.saveSnapshot(loaded, {
          reason: 'before_migration',
          label: 'Antes de atualizar ficha padrão'
        }).catch(() => {});
      }
      this.state = normalizeState(loaded);
      if (needsMigration) {
        storage.save(this.state);
      }
    } else {
      this.state = createDefaultState();
      storage.save(this.state);
    }
    storage.requestPersistence().catch(() => {});
    this.notify('init');
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(reason = 'state') {
    for (const listener of this.listeners) {
      listener({ state: this.state, ui: this.ui, reason });
    }
  }

  persist({ render = false, reason = 'state' } = {}) {
    storage.save(this.state);
    if (render) this.notify(reason);
    else this.notify('meta');
  }

  setState(nextState, { render = true } = {}) {
    this.state = normalizeState(nextState);
    this.persist({ render, reason: 'replace' });
  }

  setUI(patch, { render = true } = {}) {
    Object.assign(this.ui, patch);
    if (render) this.notify('ui');
  }

  getActivePlan() {
    return this.state.plans.find((p) => p.id === this.state.activePlanId) || this.state.plans[0];
  }

  getWorkouts() {
    const plan = this.getActivePlan();
    return plan ? plan.workouts : [];
  }

  registerExerciseInLibrary(ex) {
    const name = (ex.name || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    const idx = this.state.exerciseLibrary.findIndex((item) => item.name.toLowerCase() === key);
    const prev = idx >= 0 ? this.state.exerciseLibrary[idx] : {};
    const entry = {
      ...prev,
      name,
      type: ex.type === 'timed' ? 'timed' : 'strength',
      durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
      defaultRest: Number(ex.rest ?? ex.defaultRest) || prev.defaultRest || this.state.settings.defaultRest || 90
    };
    if (ex.catalogId) entry.catalogId = ex.catalogId;
    if (ex.primaryMuscle) entry.primaryMuscle = ex.primaryMuscle;
    if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
      entry.secondaryMuscles = ex.secondaryMuscles;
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

  getExercisePinnedNote(exerciseName) {
    const key = (exerciseName || '').trim().toLowerCase();
    if (!key) return '';
    const item = this.state.exerciseLibrary.find((entry) => (entry.name || '').trim().toLowerCase() === key);
    return item?.pinnedNote || '';
  }

  setExercisePinnedNote(exerciseOrName, noteText) {
    const ex = typeof exerciseOrName === 'string' ? { name: exerciseOrName } : (exerciseOrName || {});
    const name = (ex.name || '').trim();
    if (!name) return '';
    const cleaned = String(noteText || '').trim();
    this.registerExerciseInLibrary({ ...ex, name, pinnedNote: cleaned });
    this.persist({ render: true });
    return cleaned;
  }

  async resetAll() {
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
