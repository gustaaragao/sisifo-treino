import type { AppState, ExerciseLibraryItem, Plan, Workout } from '@/types/models';

export const STATE_SCHEMA_VERSION = 2;
export const DEFAULT_PLAN_ID = 'plan_default_ppl_ul';
export const DEFAULT_PLAN_NAME = 'PPL + Upper/Lower 5x (Padrão)';
export const LEGACY_DEFAULT_PLAN_ID = 'plan_default_ul';

const LEGACY_UL_WORKOUT_COUNTS: Readonly<Record<string, number>> = Object.freeze({
  w_upper_a: 6,
  w_lower_a: 6,
  w_upper_b: 6,
  w_lower_b: 6,
  w_upper_c: 5,
  w_lower_c: 5
});

export function createDefaultRestDays(): Record<number, string> {
  return {
    4: 'Descanso (musculação) · Opcional: corrida moderada/contínua (25–40 min, Zona 2) ou descanso total.',
    0: 'Descanso ativo · Caminhada leve, mobilidade ou corrida leve (se não correu na quinta-feira).'
  };
}

export function isUntouchedLegacyDefaultPlan(plan: Partial<Plan> | null | undefined): boolean {
  if (!plan || plan.id !== LEGACY_DEFAULT_PLAN_ID) return false;
  if ((plan.name || '').trim() !== 'Upper/Lower 6x (Padrão)') return false;
  const workouts = Array.isArray(plan.workouts) ? plan.workouts : [];
  const expectedIds = Object.keys(LEGACY_UL_WORKOUT_COUNTS);
  if (workouts.length !== expectedIds.length) return false;
  return workouts.every((w, i) => {
    const id = expectedIds[i];
    if (w?.id !== id) return false;
    const exercises = Array.isArray(w.exercises) ? w.exercises : [];
    return exercises.length === LEGACY_UL_WORKOUT_COUNTS[id]
      && exercises.every((ex) => typeof ex?.id === 'string' && ex.id.startsWith('ex_'));
  });
}

export function createDefaultWorkouts(): Workout[] {
  return [
    {
      id: 'w_push',
      name: 'Push (Peito, Ombros e Tríceps)',
      days: [1],
      notes: '11 séries válidas · Cardio opcional: 5 min corda aquecimento ou caminhada leve.',
      exercises: [
        { id: 'ex_push_1', catalogId: 'cat_supino_inclinado_halteres', name: 'Supino inclinado com halteres', type: 'strength', sets: 3, reps: '6-10', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Halteres, máquina ou barra. Foco em peitoral superior e alongamento na fase excêntrica.' },
        { id: 'ex_push_2', catalogId: 'cat_supino_reto', name: 'Supino reto', type: 'strength', sets: 2, reps: '6-10', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Halteres, barra ou máquina articulada. Controle na descida (2–3s). Apenas 2 séries válidas bem pesadas.' },
        { id: 'ex_push_3', catalogId: 'cat_elevacao_lateral', name: 'Elevação lateral', type: 'strength', sets: 3, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Polia ou halteres. Na polia (altura do punho) há maior tensão no alongamento.' },
        { id: 'ex_push_4', catalogId: 'cat_triceps_frances', name: 'Tríceps francês (Halter ou polia)', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Polia/corda ou halter. Enfatiza a cabeça longa do tríceps em posição alongada.' },
        { id: 'ex_push_5', catalogId: 'cat_triceps_corda', name: 'Tríceps corda', type: 'strength', sets: 1, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0 · Pode usar 2 séries se a recuperação de cotovelo estiver ótima.' }
      ]
    },
    {
      id: 'w_pull',
      name: 'Pull (Costas, Posterior e Bíceps)',
      days: [2],
      notes: '11 séries válidas · Cardio pós-treino: corda intervalada (8–12 min) ou corrida leve.',
      exercises: [
        { id: 'ex_pull_1', catalogId: 'cat_puxada_frontal', name: 'Puxada frontal', type: 'strength', sets: 3, reps: '6-10', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Pegada pronada ou neutra. Puxar com os cotovelos para baixo/frente.' },
        { id: 'ex_pull_2', catalogId: 'cat_remada_pronada_alta', name: 'Remada pronada alta', type: 'strength', sets: 3, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Máquina/cavalinho ou polia. Foco em trapézio médio, romboides e parte superior das costas.' },
        { id: 'ex_pull_3', catalogId: 'cat_crucifixo_inverso', name: 'Crucifixo inverso (Máquina ou polia)', type: 'strength', sets: 2, reps: '12-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Máquina ou polia. Isolamento direto para deltoide posterior.' },
        { id: 'ex_pull_4', catalogId: 'cat_rosca_inclinada', name: 'Rosca inclinada com halteres', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Banco 45° com halteres. Ótimo estímulo de hipertrofia em comprimento muscular alongado.' },
        { id: 'ex_pull_5', catalogId: 'cat_rosca_martelo_polia', name: 'Rosca martelo na polia (Corda)', type: 'strength', sets: 1, reps: '10-12', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Recruta braquial e braquiorradial sem fadigar demais o antebraço.' }
      ]
    },
    {
      id: 'w_legs',
      name: 'Legs (Quadríceps, Posterior e Panturrilha)',
      days: [3],
      notes: '12 séries válidas · Cardio sem impacto (máx. caminhada leve).',
      exercises: [
        { id: 'ex_legs_1', catalogId: 'cat_agachamento_smith', name: 'Agachamento no Smith', type: 'strength', sets: 2, reps: '6-10', durationUnit: 's', rest: 180, notes: 'RIR 1–2 · Pés levemente à frente se o foco for quadríceps; amplitude completa.' },
        { id: 'ex_legs_2', catalogId: 'cat_leg_press', name: 'Leg press', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Leg Press 45°. Evitar travar os joelhos no topo; foco em controle de carga.' },
        { id: 'ex_legs_3', catalogId: 'cat_cadeira_extensora', name: 'Cadeira extensora', type: 'strength', sets: 2, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Trabalha o reto femoral no encurtamento total.' },
        { id: 'ex_legs_4', catalogId: 'cat_cadeira_flexora', name: 'Cadeira flexora', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Sentado. Priorizada sobre a Mesa Flexora por gerar maior alongamento dos isquiotibiais.' },
        { id: 'ex_legs_5', catalogId: 'cat_stiff', name: 'Stiff', type: 'strength', sets: 2, reps: '6-10', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Stiff / RDL (halteres, barra ou Smith). Padrão de dobradiça de quadril essencial para posterior e glúteos.' },
        { id: 'ex_legs_6', catalogId: 'cat_panturrilha_em_pe', name: 'Panturrilha em pé', type: 'strength', sets: 2, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Máquina ou Smith. Pausa de 1–2 segundos no ponto mais baixo (alongamento máximo).' }
      ]
    },
    {
      id: 'w_upper',
      name: 'Upper (Superiores Completo)',
      days: [5],
      notes: '12 séries válidas · Cardio pós-treino: corda intervalada (8–12 min) ou corrida leve.',
      exercises: [
        { id: 'ex_upper_1', catalogId: 'cat_supino_inclinado_halteres', name: 'Supino inclinado com halteres', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Máquina ou halteres. Estímulo secundário para peitoral na semana.' },
        { id: 'ex_upper_2', catalogId: 'cat_puxada_frontal', name: 'Puxada frontal', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Pegada neutra ou supinada. Foco em dorsal com boa amplitude de alongamento.' },
        { id: 'ex_upper_3', catalogId: 'cat_remada_baixa', name: 'Remada baixa na polia', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 120, notes: 'RIR 1–2 · Polia baixa ou unilateral com halter. Variação de ângulo em relação à remada alta do dia de Pull.' },
        { id: 'ex_upper_4', catalogId: 'cat_elevacao_lateral', name: 'Elevação lateral', type: 'strength', sets: 2, reps: '12-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Polia ou halteres. Frequência 2x/semana para deltoide lateral.' },
        { id: 'ex_upper_5', catalogId: 'cat_triceps_corda', name: 'Tríceps corda', type: 'strength', sets: 2, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Finalização rápida de tríceps.' },
        { id: 'ex_upper_6', catalogId: 'cat_rosca_direta', name: 'Rosca direta', type: 'strength', sets: 2, reps: '10-12', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Barra W ou polia. Finalização rápida de bíceps.' }
      ]
    },
    {
      id: 'w_lower',
      name: 'Lower (Inferiores Completo)',
      days: [6],
      notes: '10 séries válidas · Cardio sem impacto (máx. caminhada leve).',
      exercises: [
        { id: 'ex_lower_1', catalogId: 'cat_leg_press', name: 'Leg press', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Leg Press 45° ou Hack Squat. Menor fadiga axial para fechar a semana.' },
        { id: 'ex_lower_2', catalogId: 'cat_stiff', name: 'Stiff', type: 'strength', sets: 2, reps: '8-12', durationUnit: 's', rest: 150, notes: 'RIR 1–2 · Stiff / RDL (halteres ou barra). Segundo estímulo semanal para glúteos e posteriores.' },
        { id: 'ex_lower_3', catalogId: 'cat_cadeira_extensora', name: 'Cadeira extensora', type: 'strength', sets: 2, reps: '12-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Isolamento seguro de quadríceps.' },
        { id: 'ex_lower_4', catalogId: 'cat_cadeira_flexora', name: 'Cadeira flexora', type: 'strength', sets: 2, reps: '10-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Sentado. Isolamento de isquiotibiais em posição alongada.' },
        { id: 'ex_lower_5', catalogId: 'cat_panturrilha_sentado', name: 'Panturrilha sentado', type: 'strength', sets: 2, reps: '12-15', durationUnit: 's', rest: 90, notes: 'RIR 0–1 · Sentado ou em pé. Controle excêntrico e pausa embaixo.' }
      ]
    }
  ];
}

export function buildLibraryFromWorkouts(
  workouts: readonly Partial<Workout>[],
  existing: readonly Partial<ExerciseLibraryItem>[] = []
): ExerciseLibraryItem[] {
  const map = new Map<string, ExerciseLibraryItem>();

  for (const item of existing) {
    if (item && item.name) {
      const name = item.name.trim();
      const entry: ExerciseLibraryItem = {
        name,
        type: item.type === 'timed' ? 'timed' : 'strength',
        durationUnit: item.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(item.defaultRest) || 90
      };
      if (item.catalogId) entry.catalogId = item.catalogId;
      if (item.primaryMuscle) entry.primaryMuscle = item.primaryMuscle;
      if (Array.isArray(item.secondaryMuscles) && item.secondaryMuscles.length) {
        entry.secondaryMuscles = [...item.secondaryMuscles];
      }
      if (item.equipment) entry.equipment = item.equipment;
      if (typeof item.pinnedNote === 'string' && item.pinnedNote.trim()) {
        entry.pinnedNote = item.pinnedNote.trim();
      }
      map.set(name.toLowerCase(), entry);
    }
  }

  for (const workout of workouts) {
    for (const ex of workout.exercises || []) {
      const key = (ex.name || '').trim().toLowerCase();
      if (!key) continue;
      const prev = map.get(key);
      const entry: ExerciseLibraryItem = {
        ...(prev || {}),
        name: ex.name.trim(),
        type: ex.type === 'timed' ? 'timed' : 'strength',
        durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(ex.rest) || prev?.defaultRest || 90
      };
      if (ex.catalogId) entry.catalogId = ex.catalogId;
      if (ex.primaryMuscle) entry.primaryMuscle = ex.primaryMuscle;
      if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
        entry.secondaryMuscles = [...ex.secondaryMuscles];
      }
      if (ex.equipment) entry.equipment = ex.equipment;
      map.set(key, entry);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function createDefaultPlan(): Plan {
  return {
    id: DEFAULT_PLAN_ID,
    name: DEFAULT_PLAN_NAME,
    updatedAt: new Date().toISOString(),
    restDays: createDefaultRestDays(),
    workouts: createDefaultWorkouts()
  };
}

export function createDefaultState(): AppState {
  const defaultPlan = createDefaultPlan();
  return {
    version: STATE_SCHEMA_VERSION,
    activePlanId: DEFAULT_PLAN_ID,
    plans: [defaultPlan],
    exerciseLibrary: buildLibraryFromWorkouts(defaultPlan.workouts),
    sessions: [],
    bodyMetrics: [],
    activeSession: null,
    settings: {
      unit: 'kg',
      weightStep: 2.5,
      defaultRest: 90,
      effortScale: 'rir',
      oneRepMaxFormula: 'epley',
      keepScreenOn: true,
      soundEnabled: true,
      vibrationEnabled: true,
      onboardingCompleted: false,
      lastBackupAt: null
    }
  };
}
