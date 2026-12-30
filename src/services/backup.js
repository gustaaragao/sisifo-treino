import { APP_NAME } from '../core/constants.js';
import {
  buildLibraryFromWorkouts,
  createDefaultWorkouts,
  DEFAULT_PLAN_ID,
  DEFAULT_PLAN_NAME,
  STATE_SCHEMA_VERSION
} from '../core/default-data.js';
import { getMuscleLabel, resolveExerciseMetadata } from '../utils/catalog-query.js';
import { formatTimeHM, roundClean, toDateInputValue } from '../utils/format.js';
import { uid } from '../utils/id.js';
import { computeSessionStats, estimateOneRepMax, isWarmupSet, normalizeSetType } from '../utils/workout-math.js';

function cloneDeep(value) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {}
  return JSON.parse(JSON.stringify(value));
}

function planSignature(plan) {
  const workouts = (plan?.workouts || []).map((w) => ({
    name: (w.name || '').trim(),
    days: [...(w.days || [])].sort(),
    notes: (w.notes || '').trim(),
    exercises: (w.exercises || []).map((e) => ({
      name: (e.name || '').trim(),
      type: e.type || 'strength',
      sets: Number(e.sets) || 1,
      reps: String(e.reps || ''),
      durationUnit: e.durationUnit || 's',
      rest: Number(e.rest) || 0,
      notes: (e.notes || '').trim()
    }))
  }));
  return JSON.stringify({ name: (plan?.name || '').trim(), workouts });
}

function isUntouchedDefaultPlan(plan) {
  if (!plan || plan.id !== DEFAULT_PLAN_ID) return false;
  const defSig = planSignature({
    name: DEFAULT_PLAN_NAME,
    workouts: createDefaultWorkouts()
  });
  return planSignature(plan) === defSig;
}

function sessionSemanticKey(s) {
  return `${s?.startedAt || ''}|${s?.finishedAt || ''}|${(s?.workoutName || '').trim().toLowerCase()}`;
}

export function buildBackupPayload(state) {
  const plans = Array.isArray(state?.plans) ? state.plans : [];
  const sessions = Array.isArray(state?.sessions) ? state.sessions : [];
  return {
    app: APP_NAME,
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    summary: {
      plans: plans.length,
      sessions: sessions.length
    },
    data: state
  };
}

export function serializeBackupJSON(state, { compact = false } = {}) {
  const payload = buildBackupPayload(state);
  return compact ? JSON.stringify(payload) : JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(rawText) {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('Conteúdo de backup vazio.');
  }

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Tenta extrair o maior bloco JSON { ... } caso o texto venha com mensagem extra (ex.: WhatsApp)
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        parsed = JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        throw new Error('Arquivo ou texto JSON inválido ou corrompido.');
      }
    } else {
      throw new Error('Arquivo ou texto JSON inválido ou incompatível.');
    }
  }

  const candidate = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || !Array.isArray(candidate.plans) || candidate.plans.length === 0) {
    throw new Error('Backup inválido: nenhuma ficha de treino encontrada.');
  }
  const hasValidPlan = candidate.plans.every((p) => p && typeof p === 'object' && Array.isArray(p.workouts));
  if (!hasValidPlan) {
    throw new Error('Backup inválido: estrutura de fichas incompatível.');
  }
  if (candidate.sessions !== undefined && !Array.isArray(candidate.sessions)) {
    throw new Error('Backup inválido: histórico de sessões incompatível.');
  }
  return candidate;
}

export function analyzeBackupImport(currentState, incomingState) {
  const curSessions = Array.isArray(currentState?.sessions) ? currentState.sessions : [];
  const incSessions = Array.isArray(incomingState?.sessions) ? incomingState.sessions : [];
  const curPlans = Array.isArray(currentState?.plans) ? currentState.plans : [];
  const incPlans = Array.isArray(incomingState?.plans) ? incomingState.plans : [];

  const curSessionIds = new Set(curSessions.map((s) => s.id).filter(Boolean));
  const curSessionKeys = new Set(curSessions.map(sessionSemanticKey));

  let newSessions = 0;
  let existingSessions = 0;
  for (const s of incSessions) {
    if ((s.id && curSessionIds.has(s.id)) || curSessionKeys.has(sessionSemanticKey(s))) {
      existingSessions += 1;
    } else {
      newSessions += 1;
    }
  }

  const curPlanById = new Map(curPlans.map((p) => [p.id, p]));
  let newPlans = 0;
  let identicalPlans = 0;
  let conflictingPlans = 0;
  let updatedDefaultPlans = 0;

  for (const p of incPlans) {
    const local = curPlanById.get(p.id);
    if (!local) {
      newPlans += 1;
    } else if (planSignature(local) === planSignature(p)) {
      identicalPlans += 1;
    } else if (isUntouchedDefaultPlan(local)) {
      updatedDefaultPlans += 1;
    } else {
      conflictingPlans += 1;
    }
  }

  return {
    incomingTotalSessions: incSessions.length,
    incomingTotalPlans: incPlans.length,
    newSessions,
    existingSessions,
    newPlans,
    identicalPlans,
    conflictingPlans,
    updatedDefaultPlans
  };
}

/**
 * Mescla um backup recebido com o estado atual sem mutar nenhuma entrada
 * e sem perder sessões nem sobrescrever fichas editadas localmente.
 */
export function mergeBackupState(currentState, incomingState, { createId = uid } = {}) {
  const cur = cloneDeep(currentState || {});
  const inc = cloneDeep(incomingState || {});

  const curPlans = Array.isArray(cur.plans) ? cur.plans : [];
  const incPlans = Array.isArray(inc.plans) ? inc.plans : [];
  const mergedPlans = [...curPlans];
  const curPlanIndex = new Map(mergedPlans.map((p, idx) => [p.id, idx]));

  let plansAdded = 0;
  let plansKept = 0;
  let plansUpdated = 0;
  let plansDuplicated = 0;

  for (const p of incPlans) {
    if (!p || !Array.isArray(p.workouts)) continue;
    const idx = curPlanIndex.get(p.id);
    if (idx === undefined) {
      mergedPlans.push(p);
      curPlanIndex.set(p.id, mergedPlans.length - 1);
      plansAdded += 1;
    } else {
      const local = mergedPlans[idx];
      if (planSignature(local) === planSignature(p)) {
        plansKept += 1;
      } else if (isUntouchedDefaultPlan(local)) {
        mergedPlans[idx] = p;
        plansUpdated += 1;
      } else {
        const copy = {
          ...p,
          id: createId('plan'),
          name: `${(p.name || 'Ficha').trim()} (Importada)`
        };
        mergedPlans.push(copy);
        curPlanIndex.set(copy.id, mergedPlans.length - 1);
        plansDuplicated += 1;
      }
    }
  }

  const curSessions = Array.isArray(cur.sessions) ? cur.sessions : [];
  const incSessions = Array.isArray(inc.sessions) ? inc.sessions : [];
  const seenIds = new Set(curSessions.map((s) => s.id).filter(Boolean));
  const seenKeys = new Set(curSessions.map(sessionSemanticKey));
  const mergedSessions = [...curSessions];
  let sessionsAdded = 0;
  let sessionsSkipped = 0;

  for (const s of incSessions) {
    if (!s || typeof s !== 'object') continue;
    const key = sessionSemanticKey(s);
    if ((s.id && seenIds.has(s.id)) || seenKeys.has(key)) {
      sessionsSkipped += 1;
      continue;
    }
    if (s.id) seenIds.add(s.id);
    seenKeys.add(key);
    mergedSessions.push(s);
    sessionsAdded += 1;
  }

  mergedSessions.sort(
    (a, b) => new Date(b.finishedAt || b.startedAt || 0) - new Date(a.finishedAt || a.startedAt || 0)
  );

  const allWorkouts = mergedPlans.flatMap((p) => p.workouts || []);
  const combinedExistingLib = [
    ...(Array.isArray(inc.exerciseLibrary) ? inc.exerciseLibrary : []),
    ...(Array.isArray(cur.exerciseLibrary) ? cur.exerciseLibrary : [])
  ];
  const mergedLibrary = buildLibraryFromWorkouts(allWorkouts, combinedExistingLib);

  const curMetrics = Array.isArray(cur.bodyMetrics) ? cur.bodyMetrics : [];
  const incMetrics = Array.isArray(inc.bodyMetrics) ? inc.bodyMetrics : [];
  const seenMetricIds = new Set(curMetrics.map((m) => m.id).filter(Boolean));
  const seenMetricKeys = new Set(curMetrics.map((m) => `${m.date || ''}|${m.weight || 0}`));
  const mergedMetrics = [...curMetrics];
  let metricsAdded = 0;

  for (const m of incMetrics) {
    if (!m || !m.date) continue;
    const key = `${m.date}|${m.weight || 0}`;
    if ((m.id && seenMetricIds.has(m.id)) || seenMetricKeys.has(key)) continue;
    if (m.id) seenMetricIds.add(m.id);
    seenMetricKeys.add(key);
    mergedMetrics.push(m);
    metricsAdded += 1;
  }
  mergedMetrics.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const mergedState = {
    version: STATE_SCHEMA_VERSION,
    activePlanId: cur.activePlanId || mergedPlans[0]?.id || DEFAULT_PLAN_ID,
    plans: mergedPlans,
    exerciseLibrary: mergedLibrary,
    sessions: mergedSessions,
    bodyMetrics: mergedMetrics,
    activeSession: cur.activeSession || null,
    settings: {
      ...(inc.settings || {}),
      ...(cur.settings || {})
    }
  };

  return {
    state: mergedState,
    report: {
      sessionsAdded,
      sessionsSkipped,
      plansAdded,
      plansKept,
      plansUpdated,
      plansDuplicated,
      metricsAdded
    }
  };
}

function escapeCSVCell(raw, { protectFormula = false } = {}) {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (protectFormula && /^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSessionsCSV(sessions = []) {
  const headers = [
    'data',
    'hora',
    'treino',
    'duracao_treino_min',
    'exercicio',
    'tipo',
    'serie',
    'concluida',
    'carga',
    'unidade',
    'reps',
    'duracao',
    'unidade_duracao',
    'volume',
    'pr_carga',
    'pr_reps',
    'pr_tempo',
    'observacoes',
    'tipo_serie',
    'rir',
    'grupo_muscular',
    '1rm_estimado'
  ];

  const rows = [headers.join(',')];
  const sorted = [...(sessions || [])].sort(
    (a, b) => new Date(b.finishedAt || b.startedAt || 0) - new Date(a.finishedAt || a.startedAt || 0)
  );

  for (const sess of sorted) {
    const dt = sess.finishedAt || sess.startedAt || '';
    const dateStr = dt ? toDateInputValue(dt) : '';
    const timeStr = dt ? formatTimeHM(dt) : '';
    const durationMin = roundClean((Number(sess.durationSeconds) || 0) / 60);
    const unit = sess.unit || 'kg';

    for (const ex of sess.exercises || []) {
      const isTimed = ex.type === 'timed';
      const durUnit = ex.durationUnit === 'min' ? 'min' : 's';
      const notes = [ex.notes, sess.notes].map((n) => (n || '').trim()).filter(Boolean).join(' | ');
      const meta = resolveExerciseMetadata(ex, []);
      const muscleLabel = getMuscleLabel(meta.primaryMuscle || ex.primaryMuscle) || '';

      (ex.sets || []).forEach((st, idx) => {
        const w = Number(st.weight) || 0;
        const r = Number(st.reps) || 0;
        const d = Number(st.duration) || 0;
        const setType = normalizeSetType(st.setType);
        const isWarmup = isWarmupSet(st);
        const volume = st.completed && !isTimed && !isWarmup ? roundClean(w * r) : 0;
        const est1RM = st.completed && !isTimed && !isWarmup ? estimateOneRepMax(w, r) : '';
        const rirVal = st.rir !== null && st.rir !== undefined && st.rir !== '' ? st.rir : '';

        const cols = [
          escapeCSVCell(dateStr),
          escapeCSVCell(timeStr),
          escapeCSVCell(sess.workoutName || '', { protectFormula: true }),
          escapeCSVCell(durationMin),
          escapeCSVCell(ex.name || '', { protectFormula: true }),
          escapeCSVCell(isTimed ? 'tempo' : 'forca'),
          escapeCSVCell(idx + 1),
          escapeCSVCell(st.completed ? 'Sim' : 'Nao'),
          escapeCSVCell(isTimed ? '' : w),
          escapeCSVCell(isTimed ? '' : unit),
          escapeCSVCell(isTimed ? '' : r),
          escapeCSVCell(isTimed ? d : ''),
          escapeCSVCell(isTimed ? durUnit : ''),
          escapeCSVCell(volume),
          escapeCSVCell(st.prWeight ? 'Sim' : ''),
          escapeCSVCell(st.prReps ? 'Sim' : ''),
          escapeCSVCell(st.prDuration ? 'Sim' : ''),
          escapeCSVCell(notes, { protectFormula: true }),
          escapeCSVCell(setType),
          escapeCSVCell(rirVal),
          escapeCSVCell(muscleLabel, { protectFormula: true }),
          escapeCSVCell(est1RM)
        ];
        rows.push(cols.join(','));
      });
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

/**
 * Parser CSV RFC 4180 zero-dependências (suporta vírgula ou ponto-e-vírgula,
 * campos entre aspas e quebras de linha internas).
 */
export function parseCSVRows(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delim = semiCount > commaCount ? ';' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => String(c || '').trim() !== ''));
}

function parseFlexibleDateISO(rawDate, rawTime = '') {
  const cleaned = String(rawDate || '').trim();
  if (!cleaned) return new Date().toISOString();
  const combined = rawTime ? `${cleaned} ${String(rawTime).trim()}` : cleaned;
  const isoCandidate = combined.includes('T') ? combined : combined.replace(' ', 'T');
  const d1 = new Date(isoCandidate);
  if (!Number.isNaN(d1.getTime())) return d1.toISOString();
  const d2 = new Date(combined);
  if (!Number.isNaN(d2.getTime())) return d2.toISOString();
  return new Date().toISOString();
}

function parseDurationStringSeconds(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 0;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  let total = 0;
  const h = s.match(/(\d+)\s*h/);
  const m = s.match(/(\d+)\s*m/);
  const sec = s.match(/(\d+)\s*s/);
  if (h) total += Number(h[1]) * 3600;
  if (m) total += Number(m[1]) * 60;
  if (sec) total += Number(sec[1]);
  return total;
}

function mapExternalSetType(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'w' || val === 'warmup' || val === 'warm-up' || val === 'warm up') return 'warmup';
  if (val === 'd' || val === 'dropset' || val === 'drop' || val === 'drop_set') return 'dropset';
  if (val === 'f' || val === 'failure' || val === 'fail') return 'failure';
  return 'normal';
}

/**
 * Importa histórico de treinos a partir de planilhas CSV exportadas do Strong, Hevy ou Sísifo.
 */
export function parseExternalCSV(rawText, { defaultUnit = 'kg', createId = uid } = {}) {
  const rows = parseCSVRows(rawText);
  if (rows.length < 2) {
    throw new Error('Arquivo CSV vazio ou sem linhas de dados.');
  }

  const headers = rows[0].map((h) => String(h || '').trim().toLowerCase());
  const colIndex = (names) => {
    for (const n of names) {
      const idx = headers.indexOf(n);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  let format = 'unknown';
  if (headers.includes('title') && headers.includes('exercise_title')) {
    format = 'hevy';
  } else if (headers.includes('workout name') && headers.includes('exercise name')) {
    format = 'strong';
  } else if (headers.includes('treino') && headers.includes('exercicio')) {
    format = 'sisifo';
  } else {
    throw new Error('Formato CSV não reconhecido. Suportamos arquivos exportados do Strong, Hevy ou Sísifo Treino.');
  }

  const sessionsMap = new Map();
  let rowsImported = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (names) => {
      const idx = colIndex(names);
      return idx >= 0 ? String(r[idx] ?? '').trim() : '';
    };

    let workoutName = '';
    let startedAt = '';
    let finishedAt = '';
    let durationSeconds = 2700;
    let exName = '';
    let setType = 'normal';
    let weight = 0;
    let reps = 0;
    let duration = 0;
    let isTimed = false;
    let durationUnit = 's';
    let unit = defaultUnit;
    let rir = null;
    let completed = true;
    let notes = '';

    if (format === 'hevy') {
      workoutName = get(['title']) || 'Treino Hevy';
      startedAt = parseFlexibleDateISO(get(['start_time']));
      finishedAt = get(['end_time']) ? parseFlexibleDateISO(get(['end_time'])) : startedAt;
      const diff = Math.floor((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 1000);
      durationSeconds = diff > 60 ? diff : 2700;
      exName = get(['exercise_title']);
      setType = mapExternalSetType(get(['set_type']));
      const hasLbs = headers.includes('weight_lbs') && !headers.includes('weight_kg');
      unit = hasLbs ? 'lb' : 'kg';
      weight = Number(get(['weight_kg', 'weight_lbs']).replace(',', '.')) || 0;
      reps = Math.floor(Number(get(['reps']).replace(',', '.')) || 0);
      duration = Number(get(['duration_seconds']).replace(',', '.')) || 0;
      isTimed = duration > 0 && reps === 0 && weight === 0;
      const rpeVal = Number(get(['rpe']).replace(',', '.'));
      if (Number.isFinite(rpeVal) && rpeVal >= 5 && rpeVal <= 10) {
        rir = roundClean(Math.max(0, 10 - rpeVal));
      }
      notes = get(['exercise_notes']);
    } else if (format === 'strong') {
      workoutName = get(['workout name']) || 'Treino Strong';
      startedAt = parseFlexibleDateISO(get(['date']));
      finishedAt = startedAt;
      const durSec = parseDurationStringSeconds(get(['duration', 'workout duration']));
      durationSeconds = durSec > 60 ? durSec : 2700;
      exName = get(['exercise name']);
      setType = mapExternalSetType(get(['set order']));
      const weightCol = headers.find((h) => h.startsWith('weight')) || 'weight';
      unit = weightCol.includes('kg') ? 'kg' : (weightCol.includes('lb') ? 'lb' : defaultUnit);
      weight = Number(get([weightCol]).replace(',', '.')) || 0;
      reps = Math.floor(Number(get(['reps']).replace(',', '.')) || 0);
      duration = Number(get(['seconds']).replace(',', '.')) || 0;
      isTimed = duration > 0 && reps === 0 && weight === 0;
      const rpeVal = Number(get(['rpe']).replace(',', '.'));
      if (Number.isFinite(rpeVal) && rpeVal >= 5 && rpeVal <= 10) {
        rir = roundClean(Math.max(0, 10 - rpeVal));
      }
      notes = get(['notes', 'workout notes']);
    } else {
      workoutName = get(['treino']).replace(/^'/, '') || 'Treino Sísifo';
      startedAt = parseFlexibleDateISO(get(['data']), get(['hora']));
      finishedAt = startedAt;
      const durMin = Number(get(['duracao_treino_min']).replace(',', '.')) || 45;
      durationSeconds = Math.max(60, Math.round(durMin * 60));
      exName = get(['exercicio']).replace(/^'/, '');
      isTimed = get(['tipo']).toLowerCase() === 'tempo';
      completed = get(['concluida']).toLowerCase() !== 'nao' && get(['concluida']).toLowerCase() !== 'não';
      unit = get(['unidade']).toLowerCase() === 'lb' ? 'lb' : (get(['unidade']).toLowerCase() === 'kg' ? 'kg' : defaultUnit);
      weight = Number(get(['carga']).replace(',', '.')) || 0;
      reps = Math.floor(Number(get(['reps']).replace(',', '.')) || 0);
      duration = Number(get(['duracao']).replace(',', '.')) || 0;
      durationUnit = get(['unidade_duracao']).toLowerCase() === 'min' ? 'min' : 's';
      setType = mapExternalSetType(get(['tipo_serie']));
      const rawRir = get(['rir']);
      if (rawRir !== '') {
        const parsedRir = Number(rawRir.replace(',', '.'));
        if (Number.isFinite(parsedRir)) rir = roundClean(Math.max(0, parsedRir));
      }
      notes = get(['observacoes']).replace(/^'/, '');
    }

    if (!exName) continue;
    rowsImported += 1;

    const sessKey = `${startedAt.slice(0, 16)}|${workoutName.toLowerCase()}`;
    if (!sessionsMap.has(sessKey)) {
      sessionsMap.set(sessKey, {
        id: createId('sess'),
        workoutId: null,
        workoutName,
        startedAt,
        finishedAt,
        durationSeconds,
        unit,
        notes: '',
        exercises: [],
        _exMap: new Map()
      });
    }

    const sess = sessionsMap.get(sessKey);
    const exKey = exName.toLowerCase();
    if (!sess._exMap.has(exKey)) {
      const meta = resolveExerciseMetadata({ name: exName }, []);
      const exObj = {
        exerciseId: createId('ex'),
        name: meta.isCustom ? exName : meta.name,
        type: isTimed ? 'timed' : 'strength',
        durationUnit,
        rest: meta.defaultRest || 90,
        notes,
        sets: []
      };
      if (meta.catalogId) exObj.catalogId = meta.catalogId;
      if (meta.primaryMuscle) exObj.primaryMuscle = meta.primaryMuscle;
      if (Array.isArray(meta.secondaryMuscles) && meta.secondaryMuscles.length) {
        exObj.secondaryMuscles = meta.secondaryMuscles;
      }
      if (meta.equipment) exObj.equipment = meta.equipment;
      sess._exMap.set(exKey, exObj);
      sess.exercises.push(exObj);
    }

    const exObj = sess._exMap.get(exKey);
    exObj.sets.push({
      id: createId('set'),
      setType,
      weight: isTimed ? 0 : Math.max(0, roundClean(weight)),
      reps: isTimed ? 0 : Math.max(0, reps),
      duration: isTimed ? Math.max(0, roundClean(duration)) : 0,
      rir,
      completed,
      prWeight: false,
      prReps: false,
      prDuration: false,
      pr1RM: false
    });
  }

  const sessions = Array.from(sessionsMap.values()).map((sess) => {
    delete sess._exMap;
    const stats = computeSessionStats(sess, sess.unit);
    return {
      ...sess,
      totalVolume: stats.totalVolume,
      completedSets: stats.completedSets,
      totalSets: stats.totalSets,
      prCount: stats.prCount
    };
  }).sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt));

  if (!sessions.length) {
    throw new Error('Nenhuma sessão válida encontrada no arquivo CSV.');
  }

  return { format, sessions, rowsImported };
}

export function getBackupHealth(state, now = new Date()) {
  const sessions = Array.isArray(state?.sessions) ? state.sessions : [];
  const lastBackupAt = state?.settings?.lastBackupAt || null;

  if (sessions.length === 0) {
    return {
      level: 'ok',
      title: 'Backup em dia',
      subtitle: lastBackupAt ? 'Último backup salvo.' : 'Nenhum treino concluído ainda para proteger.',
      newSessionsCount: 0,
      daysSinceBackup: lastBackupAt ? Math.max(0, Math.floor((now.getTime() - new Date(lastBackupAt).getTime()) / 86400000)) : null,
      lastBackupAt
    };
  }

  if (!lastBackupAt) {
    return {
      level: 'danger',
      title: 'Nenhum backup feito ainda',
      subtitle: `${sessions.length} treino(s) salvos apenas neste aparelho.`,
      newSessionsCount: sessions.length,
      daysSinceBackup: null,
      lastBackupAt: null
    };
  }

  const lastMs = new Date(lastBackupAt).getTime();
  const daysSinceBackup = Number.isNaN(lastMs)
    ? null
    : Math.max(0, Math.floor((now.getTime() - lastMs) / 86400000));

  const newSessionsCount = sessions.filter((s) => {
    const t = new Date(s.finishedAt || s.startedAt || 0).getTime();
    return !Number.isNaN(t) && t > lastMs;
  }).length;

  if (newSessionsCount >= 5 || (daysSinceBackup !== null && daysSinceBackup > 30)) {
    return {
      level: 'danger',
      title: newSessionsCount > 0 ? `${newSessionsCount} treino(s) sem backup` : 'Backup antigo (+30 dias)',
      subtitle: 'Exporte ou compartilhe um backup para proteger seu histórico.',
      newSessionsCount,
      daysSinceBackup,
      lastBackupAt
    };
  }

  if (newSessionsCount >= 1 || (daysSinceBackup !== null && daysSinceBackup > 14)) {
    return {
      level: 'warn',
      title: newSessionsCount > 0 ? `${newSessionsCount} treino(s) novo(s) desde o último backup` : 'Backup há mais de 14 dias',
      subtitle: 'Recomendamos salvar uma cópia no Drive ou WhatsApp.',
      newSessionsCount,
      daysSinceBackup,
      lastBackupAt
    };
  }

  return {
    level: 'ok',
    title: 'Backup em dia',
    subtitle: 'Todos os treinos concluídos já estão protegidos.',
    newSessionsCount: 0,
    daysSinceBackup,
    lastBackupAt
  };
}

export function downloadTextFile(content, filename, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function canNativeShareFiles() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function';
}

export function exportBackupJSON(state) {
  const jsonText = serializeBackupJSON(state, { compact: false });
  const filename = `sisifo-treino-backup-${toDateInputValue(new Date().toISOString())}.json`;
  if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.saveFile === 'function') {
    if (window.SisifoAndroid.saveFile(filename, 'application/json', jsonText)) {
      return { ok: true, method: 'android-save', filename };
    }
  }
  downloadTextFile(jsonText, filename, 'application/json;charset=utf-8');
  return { ok: true, method: 'download', filename };
}

/**
 * Compartilha o arquivo JSON usando a folha nativa do celular (Drive, WhatsApp, Telegram, E-mail),
 * usando a ponte nativa Android no APK offline ou Web Share API quando disponível.
 */
export async function shareBackupJSON(state) {
  const jsonText = serializeBackupJSON(state, { compact: false });
  const filename = `sisifo-treino-backup-${toDateInputValue(new Date().toISOString())}.json`;

  if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.shareFile === 'function') {
    if (window.SisifoAndroid.shareFile(filename, 'application/json', jsonText)) {
      return { ok: true, method: 'share', filename };
    }
  }

  if (canNativeShareFiles()) {
    let shareFile = null;
    try {
      const jsonFile = new File([jsonText], filename, { type: 'application/json' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [jsonFile] })) {
        shareFile = jsonFile;
      } else {
        const txtFile = new File([jsonText], filename, { type: 'text/plain' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [txtFile] })) {
          shareFile = txtFile;
        }
      }
    } catch {}

    if (shareFile) {
      try {
        await navigator.share({
          title: `Backup ${APP_NAME}`,
          text: `Backup dos meus treinos (${APP_NAME})`,
          files: [shareFile]
        });
        return { ok: true, method: 'share', filename };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { ok: false, method: 'cancelled', filename };
        }
        // Fallback para download abaixo em caso de erro real
      }
    }
  }

  downloadTextFile(jsonText, filename, 'application/json;charset=utf-8');
  return { ok: true, method: 'download', filename };
}

export async function copyBackupToClipboard(state) {
  const compactJson = serializeBackupJSON(state, { compact: true });

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(compactJson);
      return { ok: true, method: 'clipboard', bytes: compactJson.length };
    }
  } catch {}

  // Fallback síncrono para WebViews/APKs/ambientes sem Clipboard API
  try {
    const ta = document.createElement('textarea');
    ta.value = compactJson;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, compactJson.length);
    const copied = document.execCommand('copy');
    ta.remove();
    if (copied) return { ok: true, method: 'execCommand', bytes: compactJson.length };
  } catch {}

  return { ok: false, method: 'unavailable', bytes: compactJson.length };
}

export async function readBackupFromClipboard() {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    return await navigator.clipboard.readText();
  }
  throw new Error('Cole o texto manualmente no campo abaixo.');
}

export async function exportSessionsCSV(state) {
  const csv = buildSessionsCSV(state?.sessions || []);
  const filename = `sisifo-treino-historico-${toDateInputValue(new Date().toISOString())}.csv`;

  if (typeof window !== 'undefined' && typeof window.SisifoAndroid?.shareFile === 'function') {
    if (window.SisifoAndroid.shareFile(filename, 'text/csv', csv)) {
      return { ok: true, method: 'share', filename };
    }
  }

  if (canNativeShareFiles()) {
    try {
      const file = new File([csv], filename, { type: 'text/csv;charset=utf-8' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Histórico CSV — ${APP_NAME}`,
          text: 'Exportação de treinos em planilha CSV',
          files: [file]
        });
        return { ok: true, method: 'share', filename };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, method: 'cancelled', filename };
      }
    }
  }

  downloadTextFile(csv, filename, 'text/csv;charset=utf-8');
  return { ok: true, method: 'download', filename };
}
