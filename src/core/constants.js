export const APP_NAME = 'Sísifo Treino';
export const APP_DOMAIN = 'sisifo-treino.vercel.app';
export const APP_STORAGE_KEY = 'sisifo_treino_state_v1';
export const APP_SNAPSHOTS_FALLBACK_KEY = 'sisifo_treino_snapshots_v1';
export const REST_TIMER_STORAGE_KEY = 'sisifo_rest_timer_v1';
export const LEGACY_STORAGE_KEY = 'meus_treinos_app_state_v1';
export const IDB_NAME = 'SisifoTreinoDB';
export const IDB_VERSION = 2;
export const IDB_STORE = 'kv';
export const IDB_SNAPSHOT_STORE = 'snapshots';
export const IDB_KEY = 'state';
export const MAX_SNAPSHOTS = 8;
export const KG_TO_LB = 2.2046226218;

export const WEIGHT_STEP_OPTIONS = Object.freeze([0.5, 1, 2, 2.5, 5]);
export const REST_PRESETS = Object.freeze([0, 45, 60, 90, 120, 150, 180]);

export const SET_TYPES = Object.freeze({
  NORMAL: 'normal',
  WARMUP: 'warmup',
  DROPSET: 'dropset',
  FAILURE: 'failure'
});

export const SET_TYPE_META = Object.freeze({
  normal: { code: '', label: 'Normal', desc: 'Série válida padrão (entra no volume e PRs)' },
  warmup: { code: 'W', label: 'Aquecimento', desc: 'Excluída do volume válido e PRs · descanso curto' },
  dropset: { code: 'D', label: 'Drop set', desc: 'Pula o cronômetro de descanso automaticamente' },
  failure: { code: 'F', label: 'Falha', desc: 'Série levada até a falha muscular' }
});

export const DAY_NAMES_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Ordem visual da semana: Segunda -> Domingo
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const TABS = Object.freeze({
  HOME: 'home',
  WORKOUT: 'workout',
  PLANS: 'plans',
  HISTORY: 'history',
  SETTINGS: 'settings'
});
