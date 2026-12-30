import type { MainTab, SetType } from '@/types/models';

export const APP_NAME = 'Sísifo Treino';
export const STORAGE_STATE_KEY = '@sisifo/state_v1';
export const STORAGE_SNAPSHOTS_KEY = '@sisifo/snapshots_v1';
export const REST_TIMER_STORAGE_KEY = '@sisifo/rest_timer_v1';
export const LEGACY_MIGRATION_FLAG_KEY = '@sisifo/v2_legacy_migrated';
export const LEGACY_MIGRATION_PENDING_DEFAULT_KEY = '@sisifo/v2_pending_after_mig_error';

export const LEGACY_IDB_NAME = 'SisifoTreinoDB';
export const LEGACY_STATE_KEY = 'sisifo_treino_state_v1';
export const LEGACY_SNAPSHOTS_KEY = 'sisifo_treino_snapshots_v1';
export const LEGACY_OLD_STORAGE_KEY = 'meus_treinos_app_state_v1';

export const MAX_SNAPSHOTS = 8;
export const KG_TO_LB = 2.2046226218;
export const GITHUB_REPO = 'gustaaragao/sisifo-treino';

export const WEIGHT_STEP_OPTIONS = [0.5, 1, 2, 2.5, 5] as const;
export const REST_PRESETS = [0, 45, 60, 90, 120, 150, 180] as const;

export interface RirOption {
  readonly rir: number;
  readonly label: string;
  readonly rpe: number;
  readonly desc: string;
}

export const RIR_OPTIONS: readonly RirOption[] = Object.freeze([
  { rir: 0, label: 'RIR 0', rpe: 10, desc: 'Falha total (0 reps na reserva)' },
  { rir: 0.5, label: 'RIR 0,5', rpe: 9.5, desc: 'Talvez mais 1 rep / quase falha' },
  { rir: 1, label: 'RIR 1', rpe: 9, desc: '1 rep na reserva (muito pesado)' },
  { rir: 2, label: 'RIR 2', rpe: 8, desc: '2 reps na reserva (ideal hipertrofia)' },
  { rir: 3, label: 'RIR 3', rpe: 7, desc: '3 reps na reserva (moderado-alto)' },
  { rir: 4, label: 'RIR 4+', rpe: 6, desc: '4 ou mais reps na reserva (leve)' }
]);

export interface SetTypeMeta {
  readonly code: string;
  readonly label: string;
  readonly desc: string;
}

export const SET_TYPE_META: Readonly<Record<SetType, SetTypeMeta>> = Object.freeze({
  normal: { code: '', label: 'Normal', desc: 'Série válida padrão (entra no volume e PRs)' },
  warmup: { code: 'W', label: 'Aquecimento', desc: 'Excluída do volume válido e PRs · descanso curto' },
  dropset: { code: 'D', label: 'Drop set', desc: 'Pula o cronômetro de descanso automaticamente' },
  failure: { code: 'F', label: 'Falha', desc: 'Série levada até a falha muscular' }
});

export const DAY_NAMES_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const;
export const DAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

// Ordem visual da semana: Segunda -> Domingo
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const TABS: Readonly<Record<'HOME' | 'WORKOUT' | 'PLANS' | 'HISTORY' | 'SETTINGS', MainTab>> = Object.freeze({
  HOME: 'home',
  WORKOUT: 'workout',
  PLANS: 'plans',
  HISTORY: 'history',
  SETTINGS: 'settings'
});
