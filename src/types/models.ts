export type WeightUnit = 'kg' | 'lb';
export type DurationUnit = 's' | 'min';
export type ExerciseType = 'strength' | 'timed';
export type EffortScale = 'rir' | 'rpe' | 'off';
export type OneRepMaxFormula = 'epley' | 'brzycki';
export type SetType = 'normal' | 'warmup' | 'dropset' | 'failure';
export type MusclePeriod = 'week' | '7d' | '30d' | 'all';
export type MuscleMode = 'effective' | 'direct';
export type HistorySubTab = 'sessions' | 'muscles' | 'progress' | 'records' | 'body';
export type ProgressRange = '1m' | '3m' | '6m' | '1y' | 'all';
export type MainTab = 'home' | 'workout' | 'plans' | 'history' | 'settings';
export type ChangelogCategory = 'breaking' | 'feat' | 'fix' | 'improve' | 'maintenance';
export type UpdatePhase = 'idle' | 'checking' | 'available' | 'downloading' | 'applying' | 'ready' | 'up-to-date' | 'error';

export interface ExerciseTemplate {
  id: string;
  catalogId?: string;
  name: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  equipment?: string;
  type: ExerciseType;
  sets: number;
  reps: string;
  durationUnit: DurationUnit;
  rest: number;
  notes: string;
}

export interface Workout {
  id: string;
  name: string;
  days: number[];
  notes: string;
  exercises: ExerciseTemplate[];
}

export interface Plan {
  id: string;
  name: string;
  updatedAt: string;
  restDays?: Record<number, string>;
  workouts: Workout[];
}

export interface ExerciseLibraryItem {
  name: string;
  type: ExerciseType;
  durationUnit: DurationUnit;
  defaultRest: number;
  catalogId?: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  equipment?: string;
  pinnedNote?: string;
}

export interface SessionSet {
  id: string;
  setType?: SetType;
  weight: number;
  reps: number;
  duration: number;
  rir?: number | null;
  completed: boolean;
  prWeight?: boolean;
  prReps?: boolean;
  prDuration?: boolean;
  pr1RM?: boolean;
}

export interface SessionExercise {
  exerciseId: string;
  catalogId?: string;
  name: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  equipment?: string;
  type: ExerciseType;
  durationUnit: DurationUnit;
  repsTarget?: string;
  rest: number;
  notes: string;
  sets: SessionSet[];
}

export interface WorkoutSession {
  id: string;
  workoutId: string | null;
  workoutName: string;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  unit: WeightUnit;
  notes: string;
  exercises: SessionExercise[];
  totalVolume: number;
  completedSets: number;
  totalSets: number;
  prCount: number;
}

export interface ActiveSession {
  id: string;
  workoutId: string | null;
  workoutName: string;
  startedAt: string;
  unit: WeightUnit;
  notes: string;
  expandedIndex: number;
  exercises: SessionExercise[];
}

export interface BodyMetricEntry {
  id: string;
  date: string;
  weight: number;
  unit: WeightUnit;
  bodyFat?: number | null;
  waist?: number | null;
  chest?: number | null;
  arm?: number | null;
  thigh?: number | null;
  notes: string;
}

export interface AppSettings {
  unit: WeightUnit;
  weightStep: number;
  defaultRest: number;
  effortScale: EffortScale;
  oneRepMaxFormula: OneRepMaxFormula;
  keepScreenOn: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  onboardingCompleted: boolean;
  lastBackupAt: string | null;
}

export interface AppState {
  version: number;
  activePlanId: string;
  plans: Plan[];
  exerciseLibrary: ExerciseLibraryItem[];
  sessions: WorkoutSession[];
  bodyMetrics: BodyMetricEntry[];
  activeSession: ActiveSession | null;
  settings: AppSettings;
}

export interface AppUIState {
  tab: MainTab;
  historySubTab: HistorySubTab;
  selectedProgressExercise: string;
  progressRange: ProgressRange;
  historySearch: string;
  historyDateFilter: string;
  calendarMonthOffset: number;
  prMuscleFilter: string;
  weekOffset: number;
  editingWorkoutId: string | null;
  musclePeriod: MusclePeriod;
  muscleMode: MuscleMode;
  selectedMuscleId: string;
  changelogCategory: 'all' | ChangelogCategory;
  changelogSearch: string;
}

export interface SnapshotEntry {
  id: string;
  createdAt: string;
  reason: string;
  label: string;
  stats: {
    plansCount: number;
    sessionsCount: number;
    bodyMetricsCount: number;
    hasActiveSession: boolean;
  };
  state: AppState;
}

export interface CatalogExercise {
  id: string;
  name: string;
  aliases: readonly string[];
  primaryMuscle: string;
  secondaryMuscles: readonly string[];
  equipment: string;
  type: ExerciseType;
  durationUnit: DurationUnit;
  defaultRest: number;
  movementId: string;
  instructions: readonly string[];
  cues: readonly string[];
}

export interface ResolvedExerciseMeta {
  catalogId?: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  type: ExerciseType;
  durationUnit: DurationUnit;
  defaultRest: number;
  movementId: string;
  instructions: string[];
  cues: string[];
  isCustom: boolean;
  pinnedNote?: string;
}

export interface ChangelogItem {
  scope: string;
  text: string;
  hash: string;
}

export interface ChangelogSection {
  category: ChangelogCategory;
  items: ChangelogItem[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  previousVersion: string | null;
  summary: string;
  sections: ChangelogSection[];
}

export interface OnboardingStep {
  id: string;
  tab: MainTab;
  title: string;
  description: string;
  tips: readonly string[];
  interactiveSetup?: boolean;
}

export interface ToastMessage {
  id: string;
  message: string;
  isError: boolean;
}

export interface RestTimerSnapshot {
  active: boolean;
  paused: boolean;
  finished: boolean;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
}

export interface AppUpdateState {
  supported: boolean;
  currentVersion: string;
  currentVersionCode: number;
  remoteVersion: string;
  downloadUrl: string;
  releaseUrl: string;
  sizeBytes: number;
  updateAvailable: boolean;
  updatePhase: UpdatePhase;
  downloadProgress: number;
  statusMessage: string;
}

export interface LegacyMigrationPayload {
  state?: Partial<AppState> | null;
  snapshots?: SnapshotEntry[];
  restTimer?: Record<string, unknown> | null;
  source?: 'indexeddb' | 'localstorage' | 'legacy_localstorage' | 'none';
}
