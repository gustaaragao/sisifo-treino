export function createDefaultWorkouts() {
  return [
    {
      id: 'w_upper_a',
      name: 'Upper A (força)',
      days: [1],
      notes: 'Foco em progressão de carga nos compostos.',
      exercises: [
        { id: 'ex_ua_1', catalogId: 'cat_supino_reto', name: 'Supino reto', type: 'strength', sets: 4, reps: '6-8', durationUnit: 's', rest: 120, notes: '' },
        { id: 'ex_ua_2', catalogId: 'cat_remada_curvada', name: 'Remada curvada', type: 'strength', sets: 4, reps: '6-10', durationUnit: 's', rest: 120, notes: '' },
        { id: 'ex_ua_3', catalogId: 'cat_desenvolvimento_halteres', name: 'Desenvolvimento com halteres', type: 'strength', sets: 3, reps: '8-10', durationUnit: 's', rest: 90, notes: '' },
        { id: 'ex_ua_4', catalogId: 'cat_puxada_frontal', name: 'Puxada frontal', type: 'strength', sets: 3, reps: '8-10', durationUnit: 's', rest: 90, notes: '' },
        { id: 'ex_ua_5', catalogId: 'cat_triceps_testa', name: 'Tríceps testa', type: 'strength', sets: 3, reps: '8-12', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ua_6', catalogId: 'cat_rosca_direta', name: 'Rosca direta', type: 'strength', sets: 3, reps: '8-12', durationUnit: 's', rest: 60, notes: '' }
      ]
    },
    {
      id: 'w_lower_a',
      name: 'Lower A (quadríceps)',
      days: [2],
      notes: 'Ênfase em quadríceps e controle excêntrico.',
      exercises: [
        { id: 'ex_la_1', catalogId: 'cat_agachamento_livre', name: 'Agachamento livre', type: 'strength', sets: 4, reps: '6-10', durationUnit: 's', rest: 150, notes: '' },
        { id: 'ex_la_2', catalogId: 'cat_leg_press', name: 'Leg press', type: 'strength', sets: 3, reps: '10-12', durationUnit: 's', rest: 120, notes: '' },
        { id: 'ex_la_3', catalogId: 'cat_cadeira_extensora', name: 'Cadeira extensora', type: 'strength', sets: 3, reps: '12-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_la_4', catalogId: 'cat_passada', name: 'Passada', type: 'strength', sets: 3, reps: '10 por perna', durationUnit: 's', rest: 90, notes: '10 repetições por perna' },
        { id: 'ex_la_5', catalogId: 'cat_panturrilha_em_pe', name: 'Panturrilha em pé', type: 'strength', sets: 4, reps: '12-15', durationUnit: 's', rest: 60, notes: '' }
      ]
    },
    {
      id: 'w_cardio_abs_1',
      name: 'Cardio + abdômen',
      days: [3],
      notes: 'Ritmo moderado no cardio e execução controlada no abdômen.',
      exercises: [
        { id: 'ex_ca1_1', catalogId: 'cat_cardio_moderado', name: 'Cardio moderado', type: 'timed', sets: 1, reps: '25-35 min', durationUnit: 'min', rest: 60, notes: 'Ritmo moderado contínuo' },
        { id: 'ex_ca1_2', catalogId: 'cat_abdominal_polia', name: 'Abdominal na polia', type: 'strength', sets: 3, reps: '10-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ca1_3', catalogId: 'cat_elevacao_pernas', name: 'Elevação de pernas', type: 'strength', sets: 3, reps: '12-15', durationUnit: 's', rest: 60, notes: 'Deixe carga 0 se usar peso corporal' },
        { id: 'ex_ca1_4', catalogId: 'cat_prancha', name: 'Prancha', type: 'timed', sets: 3, reps: '30-60 s', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ca1_5', catalogId: 'cat_abdominal_infra', name: 'Abdominal infra', type: 'strength', sets: 3, reps: '15-20', durationUnit: 's', rest: 60, notes: '' }
      ]
    },
    {
      id: 'w_upper_b',
      name: 'Upper B (hipertrofia)',
      days: [4],
      notes: 'Maior volume e foco em conexão mente-músculo.',
      exercises: [
        { id: 'ex_ub_1', catalogId: 'cat_supino_inclinado_halteres', name: 'Supino inclinado com halteres', type: 'strength', sets: 4, reps: '8-12', durationUnit: 's', rest: 90, notes: '' },
        { id: 'ex_ub_2', catalogId: 'cat_remada_unilateral', name: 'Remada unilateral', type: 'strength', sets: 4, reps: '8-12', durationUnit: 's', rest: 90, notes: '' },
        { id: 'ex_ub_3', catalogId: 'cat_elevacao_lateral', name: 'Elevação lateral', type: 'strength', sets: 4, reps: '12-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ub_4', catalogId: 'cat_crucifixo_crossover', name: 'Crucifixo ou crossover', type: 'strength', sets: 3, reps: '12-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ub_5', catalogId: 'cat_face_pull', name: 'Face pull', type: 'strength', sets: 3, reps: '12-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ub_6', catalogId: 'cat_triceps_corda', name: 'Tríceps corda', type: 'strength', sets: 3, reps: '10-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ub_7', catalogId: 'cat_rosca_martelo', name: 'Rosca martelo', type: 'strength', sets: 3, reps: '10-12', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ub_8', catalogId: 'cat_rosca_punho', name: 'Rosca de punho', type: 'strength', sets: 3, reps: '12-15', durationUnit: 's', rest: 60, notes: '' }
      ]
    },
    {
      id: 'w_lower_b',
      name: 'Lower B (posterior e glúteo)',
      days: [5],
      notes: 'Ênfase em cadeia posterior e glúteos.',
      exercises: [
        { id: 'ex_lb_1', catalogId: 'cat_stiff', name: 'Stiff', type: 'strength', sets: 4, reps: '6-10', durationUnit: 's', rest: 120, notes: '' },
        { id: 'ex_lb_2', catalogId: 'cat_elevacao_pelvica', name: 'Elevação pélvica', type: 'strength', sets: 3, reps: '8-12', durationUnit: 's', rest: 90, notes: '' },
        { id: 'ex_lb_3', catalogId: 'cat_mesa_flexora', name: 'Mesa flexora', type: 'strength', sets: 3, reps: '10-12', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_lb_4', catalogId: 'cat_agachamento_bulgaro', name: 'Agachamento búlgaro', type: 'strength', sets: 3, reps: '10 por perna', durationUnit: 's', rest: 90, notes: '10 repetições por perna' },
        { id: 'ex_lb_5', catalogId: 'cat_panturrilha_sentado', name: 'Panturrilha sentado', type: 'strength', sets: 4, reps: '12-15', durationUnit: 's', rest: 60, notes: '' }
      ]
    },
    {
      id: 'w_cardio_abs_2',
      name: 'Cardio leve + abdômen',
      days: [6],
      notes: 'Recuperação ativa e core.',
      exercises: [
        { id: 'ex_ca2_1', catalogId: 'cat_cardio_leve', name: 'Cardio leve', type: 'timed', sets: 1, reps: '20-30 min', durationUnit: 'min', rest: 60, notes: '' },
        { id: 'ex_ca2_2', catalogId: 'cat_prancha_lateral', name: 'Prancha lateral', type: 'strength', sets: 3, reps: '12-15 por lado', durationUnit: 's', rest: 60, notes: '12-15 por lado (ou ajuste para tempo se preferir)' },
        { id: 'ex_ca2_3', catalogId: 'cat_roda_abdominal', name: 'Roda abdominal', type: 'strength', sets: 3, reps: '10-15', durationUnit: 's', rest: 60, notes: '' },
        { id: 'ex_ca2_4', catalogId: 'cat_prancha', name: 'Prancha', type: 'timed', sets: 2, reps: '45-60 s', durationUnit: 's', rest: 60, notes: '' }
      ]
    }
  ];
}

export function buildLibraryFromWorkouts(workouts, existing = []) {
  const map = new Map();

  for (const item of existing) {
    if (item && item.name) {
      const entry = {
        name: item.name.trim(),
        type: item.type === 'timed' ? 'timed' : 'strength',
        durationUnit: item.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(item.defaultRest) || 90
      };
      if (item.catalogId) entry.catalogId = item.catalogId;
      if (item.primaryMuscle) entry.primaryMuscle = item.primaryMuscle;
      if (Array.isArray(item.secondaryMuscles) && item.secondaryMuscles.length) {
        entry.secondaryMuscles = item.secondaryMuscles;
      }
      if (item.equipment) entry.equipment = item.equipment;
      map.set(item.name.trim().toLowerCase(), entry);
    }
  }

  for (const workout of workouts) {
    for (const ex of workout.exercises || []) {
      const key = (ex.name || '').trim().toLowerCase();
      if (!key) continue;
      const prev = map.get(key) || {};
      const entry = {
        ...prev,
        name: ex.name.trim(),
        type: ex.type === 'timed' ? 'timed' : 'strength',
        durationUnit: ex.durationUnit === 'min' ? 'min' : 's',
        defaultRest: Number(ex.rest) || prev.defaultRest || 90
      };
      if (ex.catalogId) entry.catalogId = ex.catalogId;
      if (ex.primaryMuscle) entry.primaryMuscle = ex.primaryMuscle;
      if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length) {
        entry.secondaryMuscles = ex.secondaryMuscles;
      }
      if (ex.equipment) entry.equipment = ex.equipment;
      map.set(key, entry);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function createDefaultState() {
  const workouts = createDefaultWorkouts();
  return {
    version: 1,
    activePlanId: 'plan_default_ul',
    plans: [
      {
        id: 'plan_default_ul',
        name: 'Upper/Lower 6x (Padrão)',
        updatedAt: new Date().toISOString(),
        workouts
      }
    ],
    exerciseLibrary: buildLibraryFromWorkouts(workouts),
    sessions: [],
    activeSession: null,
    settings: {
      unit: 'kg',
      weightStep: 2.5,
      defaultRest: 90,
      soundEnabled: true,
      vibrationEnabled: true,
      lastBackupAt: null
    }
  };
}
