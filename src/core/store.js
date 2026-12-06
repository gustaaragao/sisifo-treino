import { TABS } from './constants.js';
import { buildLibraryFromWorkouts, createDefaultState } from './default-data.js';
import { storage } from './storage.js';

export function normalizeState(raw) {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;

  const merged = {
    version: 1,
    activePlanId: raw.activePlanId || def.activePlanId,
    plans: Array.isArray(raw.plans) && raw.plans.length > 0 ? raw.plans : def.plans,
    exerciseLibrary: Array.isArray(raw.exerciseLibrary) ? raw.exerciseLibrary : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    activeSession: raw.activeSession || null,
    settings: {
      ...def.settings,
      ...(raw.settings || {})
    }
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
      weekOffset: 0,
      editingWorkoutId: null
    };
    this.listeners = new Set();
  }

  async init() {
    const loaded = await storage.load();
    if (loaded) {
      this.state = normalizeState(loaded);
    } else {
      this.state = createDefaultState();
      storage.save(this.state);
    }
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
    const entry = {
      name,
      type: ex.type === 'timed' ? 'timed' : 'strength',
      durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
      defaultRest: Number(ex.rest) || this.state.settings.defaultRest || 90
    };
    const idx = this.state.exerciseLibrary.findIndex((item) => item.name.toLowerCase() === key);
    if (idx >= 0) {
      this.state.exerciseLibrary[idx] = entry;
    } else {
      this.state.exerciseLibrary.push(entry);
      this.state.exerciseLibrary.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
  }

  async resetAll() {
    await storage.clearAll();
    this.state = createDefaultState();
    this.ui.editingWorkoutId = null;
    this.ui.selectedProgressExercise = '';
    this.ui.tab = TABS.HOME;
    this.persist({ render: true, reason: 'reset' });
  }
}

export const store = new AppStore();
