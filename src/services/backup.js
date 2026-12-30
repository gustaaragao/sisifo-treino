import { APP_NAME } from '../core/constants.js';
import {
  buildLibraryFromWorkouts,
  createDefaultWorkouts,
  DEFAULT_PLAN_ID,
  DEFAULT_PLAN_NAME,
  STATE_SCHEMA_VERSION
} from '../core/default-data.js';
import { formatTimeHM, roundClean, toDateInputValue } from '../utils/format.js';
import { uid } from '../utils/id.js';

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

  const mergedState = {
    version: STATE_SCHEMA_VERSION,
    activePlanId: cur.activePlanId || mergedPlans[0]?.id || DEFAULT_PLAN_ID,
    plans: mergedPlans,
    exerciseLibrary: mergedLibrary,
    sessions: mergedSessions,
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
      plansDuplicated
    }
  };
}

function escapeCSVCell(raw, { protectFormula = false } = {}) {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (protectFormula && /^[=+\-@\t\r]/.test(str)) {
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
    'observacoes'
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

      (ex.sets || []).forEach((st, idx) => {
        const w = Number(st.weight) || 0;
        const r = Number(st.reps) || 0;
        const d = Number(st.duration) || 0;
        const volume = st.completed && !isTimed ? roundClean(w * r) : 0;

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
          escapeCSVCell(notes, { protectFormula: true })
        ];
        rows.push(cols.join(','));
      });
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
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
