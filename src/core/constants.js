export const APP_NAME = 'Sísifo Treino';
export const APP_DOMAIN = 'sisifo-treino.vercel.app';
export const APP_STORAGE_KEY = 'sisifo_treino_state_v1';
export const APP_SNAPSHOTS_FALLBACK_KEY = 'sisifo_treino_snapshots_v1';
export const LEGACY_STORAGE_KEY = 'meus_treinos_app_state_v1';
export const IDB_NAME = 'SisifoTreinoDB';
export const IDB_VERSION = 2;
export const IDB_STORE = 'kv';
export const IDB_SNAPSHOT_STORE = 'snapshots';
export const IDB_KEY = 'state';
export const MAX_SNAPSHOTS = 8;
export const KG_TO_LB = 2.2046226218;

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
