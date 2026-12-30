import { TABS } from '../core/constants.js';
import {
  buildLibraryFromWorkouts,
  createDefaultRestDays,
  createDefaultWorkouts,
  DEFAULT_PLAN_NAME
} from '../core/default-data.js';
import { storage } from '../core/storage.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import {
  openBackupImportChoiceModal,
  openPasteBackupModal
} from '../components/modals/backup-import-modal.js';
import { showToast } from '../components/toast-stack.js';
import {
  copyBackupToClipboard,
  exportBackupJSON,
  exportSessionsCSV,
  getBackupHealth,
  mergeBackupState,
  parseBackupJSON,
  parseExternalCSV,
  shareBackupJSON
} from '../services/backup.js';
import { startOnboardingTour } from '../services/onboarding-tour.js';
import { restTimer } from '../services/rest-timer.js';
import { clearStopwatches } from '../services/workout-session.js';
import { playRestBeep, triggerVibration } from '../utils/feedback.js';
import { esc, formatDateShort, formatNumber, formatTimeHM } from '../utils/format.js';
import { uid } from '../utils/id.js';
import { applyPWAUpdate, checkForPWAUpdates, getPWAState, subscribePWA } from '../utils/pwa.js';
import { convertWeight } from '../utils/workout-math.js';

const REASON_LABELS = {
  workout_finish: 'Treino salvo',
  before_import: 'Antes de importar',
  before_migration: 'Antes de atualizar ficha',
  before_wipe: 'Antes de apagar tudo',
  before_restore: 'Antes de restaurar',
  manual: 'Manual'
};

function formatSnapshotDate(iso) {
  if (!iso) return '';
  return `${formatDateShort(iso)} às ${formatTimeHM(iso)}`;
}

function getInstallModeLabel(mode) {
  if (mode === 'apk') return 'APK Android';
  if (mode === 'installed') return 'App instalado';
  if (mode === 'standalone-file') return 'Arquivo offline';
  return 'Navegador';
}

function openApkGuideModal() {
  const modal = getModal();
  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Sobre o APK Android Offline</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <p class="text-sm text-muted" style="margin:0 0 12px;line-height:1.5;">
      O <strong>Sísifo Treino</strong> é compilado como um <strong>APK Android 100% offline</strong> (WebView com assets embutidos no próprio aplicativo), sem depender de servidor externo.
    </p>
    <div class="detail-section" style="margin-bottom:14px;">
      <div style="font-weight:700;font-size:0.92rem;margin-bottom:4px;">Como atualizar no celular</div>
      <p class="text-xs text-muted" style="margin:0;line-height:1.45;">
        Com o repositório público no GitHub, o próprio aplicativo verifica novas releases automaticamente (ou pelo botão <strong>Verificar atualização</strong> nesta tela), baixa o <code>sisifo-treino.apk</code> oficial e abre o instalador do Android mantendo seus treinos e histórico.
      </p>
    </div>
    <button type="button" class="btn btn-primary btn-block" data-modal-action="close">Entendi</button>
  `);
}

function renderAppInfoSummary(pwa) {
  const isBusy = pwa.updatePhase === 'checking' || pwa.updatePhase === 'downloading' || pwa.updatePhase === 'applying';
  let updateLabel = 'Verificar atualização';
  let updateClass = 'btn-secondary';

  if (pwa.updatePhase === 'checking') {
    updateLabel = 'Verificando...';
  } else if (pwa.updatePhase === 'downloading') {
    updateLabel = pwa.apkDownloadProgress > 0
      ? `Baixando APK (${pwa.apkDownloadProgress}%)...`
      : 'Baixando APK...';
  } else if (pwa.updatePhase === 'applying') {
    updateLabel = 'Abrindo instalador...';
    updateClass = 'btn-primary';
  } else if (pwa.updateAvailable && pwa.updatePhase === 'ready') {
    updateLabel = pwa.remoteVersion
      ? `Atualizar para v${pwa.remoteVersion.replace(/^v/i, '')}`
      : 'Instalar atualização';
    updateClass = 'btn-primary';
  }

  return `
    <div class="section-label">
      <span>Aplicativo</span>
      <span class="badge tabular">${esc(pwa.version)}</span>
    </div>
    <div class="pwa-meta-row">
      <span class="badge badge-primary">100% Offline</span>
      <span class="badge">${esc(getInstallModeLabel(pwa.installMode))}</span>
    </div>
    ${pwa.canNativeUpdate ? `
      <button type="button" class="btn ${updateClass} btn-sm btn-block mb-2" data-set-action="check-update" ${isBusy ? 'disabled' : ''}>
        ${esc(updateLabel)}
      </button>
    ` : ''}
    ${pwa.statusMessage ? `<div class="pwa-status-text text-xs text-muted mb-2" role="status" aria-live="polite">${esc(pwa.statusMessage)}</div>` : ''}
    <div class="backup-actions-grid mb-2">
      <button type="button" class="btn btn-secondary btn-sm" data-set-action="open-changelog">
        Histórico de versões
      </button>
      <button type="button" class="btn btn-secondary btn-sm" data-set-action="start-tour">
        Tour guiado
      </button>
    </div>
    <div class="btn-row">
      ${!pwa.isNativeApk && !pwa.isStandaloneFile ? `
        <a class="btn btn-secondary btn-sm" style="text-decoration:none;" href="./sisifo-treino-offline.html" download="sisifo-treino-offline.html">
          Cópia offline (.html)
        </a>
      ` : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-set-action="apk-info">
        Sobre o APK Android
      </button>
    </div>
  `;
}

export function mountSettingsView(container) {
  const s = store.state.settings;
  const pwa = getPWAState();
  const health = getBackupHealth(store.state);

  const lastBackupText = health.lastBackupAt
    ? `Último backup: ${formatSnapshotDate(health.lastBackupAt)}`
    : 'Nenhum backup exportado ainda';

  container.innerHTML = `
    <header class="page-header">
      <div>
        <h1 class="page-title">Configurações</h1>
        <p class="page-subtitle">Treino, backup e dados locais</p>
      </div>
    </header>

    <section class="card">
      <div class="section-label"><span>Preferências de treino</span></div>

      <div class="grid-2 settings-pref-grid">
        <div class="field">
          <label>Unidade</label>
          <div class="segmented" style="margin-bottom:0;">
            <button type="button" class="segmented-btn ${s.unit === 'kg' ? 'active' : ''}" data-set-action="unit" data-val="kg">kg</button>
            <button type="button" class="segmented-btn ${s.unit === 'lb' ? 'active' : ''}" data-set-action="unit" data-val="lb">lb</button>
          </div>
        </div>
        <div class="field">
          <label>Passo (${esc(s.unit)})</label>
          <div class="segmented" style="margin-bottom:0;">
            <button type="button" class="segmented-btn ${s.weightStep === 1 ? 'active' : ''}" data-set-action="step" data-val="1">1</button>
            <button type="button" class="segmented-btn ${s.weightStep === 2.5 ? 'active' : ''}" data-set-action="step" data-val="2.5">2,5</button>
            <button type="button" class="segmented-btn ${s.weightStep === 5 ? 'active' : ''}" data-set-action="step" data-val="5">5</button>
          </div>
        </div>
      </div>

      <div class="grid-2 settings-pref-grid">
        <div class="field">
          <label>Esforço</label>
          <div class="segmented" style="margin-bottom:0;">
            <button type="button" class="segmented-btn ${(s.effortScale || 'rir') === 'rir' ? 'active' : ''}" data-set-action="effort-scale" data-val="rir">RIR</button>
            <button type="button" class="segmented-btn ${s.effortScale === 'rpe' ? 'active' : ''}" data-set-action="effort-scale" data-val="rpe">RPE</button>
            <button type="button" class="segmented-btn ${s.effortScale === 'off' ? 'active' : ''}" data-set-action="effort-scale" data-val="off">Off</button>
          </div>
        </div>
        <div class="field">
          <label>Fórmula 1RM</label>
          <div class="segmented" style="margin-bottom:0;">
            <button type="button" class="segmented-btn ${(s.oneRepMaxFormula || 'epley') === 'epley' ? 'active' : ''}" data-set-action="orm-formula" data-val="epley">Epley</button>
            <button type="button" class="segmented-btn ${s.oneRepMaxFormula === 'brzycki' ? 'active' : ''}" data-set-action="orm-formula" data-val="brzycki">Brzycki</button>
          </div>
        </div>
      </div>

      <div class="field">
        <label for="default-rest-input">Descanso padrão (segundos)</label>
        <div class="rest-default-row">
          <input id="default-rest-input" type="number" inputmode="numeric" min="10" max="600" class="input tabular" value="${esc(s.defaultRest)}" />
          <div class="rest-default-presets">
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="60">60s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="90">90s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="120">120s</button>
          </div>
        </div>
      </div>

      <div class="divider"></div>

      <div class="switch-row">
        <div class="switch-row-text">
          <div style="font-weight:700;">Manter tela acesa no treino</div>
          <div class="text-xs text-muted">Evita bloqueio enquanto há treino ativo</div>
        </div>
        <button type="button" class="switch ${s.keepScreenOn !== false ? 'on' : ''}" role="switch" aria-checked="${s.keepScreenOn !== false}" aria-label="Ativar ou desativar tela acesa no treino" data-set-action="toggle" data-key="keepScreenOn"></button>
      </div>
      <div class="switch-row">
        <div class="switch-row-text">
          <div style="font-weight:700;">Som no fim do descanso</div>
          <div class="text-xs text-muted">Bipe e notificação nativa no APK</div>
        </div>
        <div class="switch-row-control">
          <button type="button" class="btn btn-ghost btn-sm" data-set-action="test-sound">Testar</button>
          <button type="button" class="switch ${s.soundEnabled ? 'on' : ''}" role="switch" aria-checked="${s.soundEnabled}" aria-label="Ativar ou desativar som" data-set-action="toggle" data-key="soundEnabled"></button>
        </div>
      </div>
      <div class="switch-row">
        <div class="switch-row-text">
          <div style="font-weight:700;">Vibração no fim do descanso</div>
          <div class="text-xs text-muted">Haptics e alerta ao terminar séries</div>
        </div>
        <div class="switch-row-control">
          <button type="button" class="btn btn-ghost btn-sm" data-set-action="test-vibe">Testar</button>
          <button type="button" class="switch ${s.vibrationEnabled ? 'on' : ''}" role="switch" aria-checked="${s.vibrationEnabled}" aria-label="Ativar ou desativar vibração" data-set-action="toggle" data-key="vibrationEnabled"></button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="section-label">
        <span>Backup e Dados</span>
        <span class="badge tabular">${store.state.sessions.length} treino(s)</span>
      </div>

      <div class="backup-health backup-health--${esc(health.level)}">
        <div class="backup-health-title">${esc(health.title)}</div>
        <div class="text-xs text-muted">${esc(lastBackupText)}</div>
      </div>

      <button type="button" class="btn btn-primary btn-block mb-2" data-set-action="share-backup">
        Compartilhar backup (JSON)
      </button>

      <div class="backup-actions-grid mb-2">
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="import">Importar JSON</button>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="import-csv">Importar CSV (Strong/Hevy)</button>
      </div>

      <details class="settings-details">
        <summary class="settings-details-summary">
          <span>Mais opções de backup e cofre local</span>
          <span class="badge" id="storage-persist-badge">Carregando...</span>
        </summary>
        <div class="settings-details-body">
          <div class="backup-actions-grid mb-3">
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="export">Baixar JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="copy-backup">Copiar JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="paste-backup">Colar JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-set-action="export-csv">Exportar CSV</button>
          </div>

          <div class="section-label">
            <span>Cofre local (Auto-Snapshots)</span>
            <button type="button" class="btn btn-ghost btn-sm" data-set-action="create-snapshot">+ Criar ponto</button>
          </div>
          <div id="snapshots-list-wrap" class="snapshot-list">
            <div class="text-xs text-muted">Carregando pontos de restauração...</div>
          </div>
        </div>
      </details>

      <input id="settings-import-file" type="file" accept="application/json,.json,text/plain,.txt" class="sr-only" />
      <input id="settings-import-csv-file" type="file" accept=".csv,text/csv,text/plain" class="sr-only" />
    </section>

    <section class="card">
      <div id="settings-pwa-card">
        ${renderAppInfoSummary(pwa)}
      </div>

      <details class="settings-details mt-3">
        <summary class="settings-details-summary">
          <span>Restaurar ficha padrão ou apagar dados</span>
        </summary>
        <div class="settings-details-body" style="display:flex;flex-direction:column;gap:10px;">
          <button type="button" class="btn btn-secondary btn-block btn-sm" data-set-action="restore-default">
            Adicionar ficha padrão PPL + Upper/Lower
          </button>
          <button type="button" class="btn btn-danger btn-block btn-sm" data-set-action="wipe">
            Apagar todos os dados
          </button>
        </div>
      </details>
    </section>
  `;

  let destroyed = false;
  const fileInput = container.querySelector('#settings-import-file');
  const csvFileInput = container.querySelector('#settings-import-csv-file');
  const pwaCard = container.querySelector('#settings-pwa-card');
  const snapshotsWrap = container.querySelector('#snapshots-list-wrap');
  const persistBadge = container.querySelector('#storage-persist-badge');

  const markBackupDone = () => {
    store.state.settings.lastBackupAt = new Date().toISOString();
    store.persist({ render: true });
  };

  const handleParsedBackup = (candidate) => {
    openBackupImportChoiceModal({
      currentState: store.state,
      incomingState: candidate,
      onMerge: async () => {
        await storage.saveSnapshot(store.state, {
          reason: 'before_import',
          label: 'Antes de mesclar backup'
        }).catch(() => {});
        const { state: merged, report } = mergeBackupState(store.state, candidate);
        store.setState(merged, { render: true });
        showToast(`Mesclado! +${report.sessionsAdded} treino(s) e +${report.plansAdded + report.plansDuplicated} ficha(s).`);
      },
      onReplace: async () => {
        await storage.saveSnapshot(store.state, {
          reason: 'before_import',
          label: 'Antes de substituir backup'
        }).catch(() => {});
        clearStopwatches();
        restTimer.stop();
        store.ui.editingWorkoutId = null;
        store.ui.selectedProgressExercise = '';
        store.ui.tab = TABS.HOME;
        store.setState(candidate, { render: true });
        showToast('Backup restaurado com sucesso!');
      }
    });
  };

  const refreshSnapshotsUI = async () => {
    const [snaps, storageHealth] = await Promise.all([
      storage.listSnapshots(),
      storage.getStorageHealth()
    ]);
    if (destroyed) return;

    if (persistBadge) {
      persistBadge.textContent = storageHealth.persisted
        ? `${snaps.length} salvo(s) · Persistente`
        : `${snaps.length} salvo(s)`;
    }

    if (!snapshotsWrap) return;
    if (!snaps.length) {
      snapshotsWrap.innerHTML = '<div class="text-xs text-muted">Nenhum ponto de restauração salvo ainda.</div>';
      return;
    }

    snapshotsWrap.innerHTML = snaps.map((snap) => `
      <div class="snapshot-item">
        <div style="min-width:0;flex:1;">
          <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(snap.label)}</div>
          <div class="text-xs text-muted">
            ${esc(REASON_LABELS[snap.reason] || 'Backup')} · ${esc(formatSnapshotDate(snap.createdAt))} · ${snap.stats?.sessionsCount ?? 0} treino(s)
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="restore-snapshot" data-snap-id="${esc(snap.id)}">
          Restaurar
        </button>
      </div>
    `).join('');
  };

  refreshSnapshotsUI();

  const unsubscribePwa = subscribePWA((nextPwa) => {
    if (destroyed || !pwaCard) return;
    pwaCard.innerHTML = renderAppInfoSummary(nextPwa);
  });

  const onCsvFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseExternalCSV(reader.result, { defaultUnit: store.state.settings.unit || 'kg' });
        const fmtLabels = { strong: 'Strong', hevy: 'Hevy', sisifo: 'Sísifo Treino' };
        getModal().confirm({
          title: `Importar CSV (${fmtLabels[parsed.format] || parsed.format})?`,
          message: `Foram detectadas ${parsed.sessions.length} sessão(ões) (${parsed.rowsImported} séries). Elas serão mescladas ao seu histórico sem apagar treinos existentes.`,
          confirmText: 'Importar sessões',
          onConfirm: async () => {
            await storage.saveSnapshot(store.state, {
              reason: 'before_import',
              label: `Antes de importar CSV (${fmtLabels[parsed.format] || 'CSV'})`
            }).catch(() => {});
            const incoming = {
              plans: [],
              sessions: parsed.sessions,
              exerciseLibrary: [],
              settings: {}
            };
            const { state: merged, report } = mergeBackupState(store.state, incoming);
            store.setState(merged, { render: true });
            showToast(`CSV importado! +${report.sessionsAdded} treino(s) adicionado(s).`);
          }
        });
      } catch (err) {
        showToast(err.message || 'Não foi possível importar o arquivo CSV.', true);
      }
    };
    reader.readAsText(file);
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const candidate = parseBackupJSON(reader.result);
        handleParsedBackup(candidate);
      } catch (err) {
        showToast(err.message || 'Não foi possível ler o arquivo JSON.', true);
      }
    };
    reader.readAsText(file);
  };

  const onInput = (e) => {
    if (e.target.id === 'default-rest-input') {
      store.state.settings.defaultRest = Math.max(10, Math.min(600, Number(e.target.value) || 90));
      store.persist({ render: false });
    }
  };

  const onClick = async (e) => {
    const btn = e.target.closest('[data-set-action]');
    if (!btn) return;
    const act = btn.dataset.setAction;

    if (act === 'unit') {
      const newUnit = btn.dataset.val;
      if (store.state.settings.unit === newUnit) return;
      const oldUnit = store.state.settings.unit;
      store.state.settings.unit = newUnit;
      const active = store.state.activeSession;
      if (active && active.unit !== newUnit) {
        active.exercises.forEach((ex) => {
          if (ex.type === 'timed') return;
          ex.sets.forEach((st) => {
            st.weight = convertWeight(st.weight, oldUnit, newUnit);
          });
        });
        active.unit = newUnit;
      }
      showToast(`Unidade alterada para ${newUnit}.`);
      store.persist({ render: true });
    } else if (act === 'step') {
      store.state.settings.weightStep = Number(btn.dataset.val);
      showToast(`Incremento ajustado para ${formatNumber(store.state.settings.weightStep, 1)} ${store.state.settings.unit}.`);
      store.persist({ render: true });
    } else if (act === 'effort-scale') {
      store.state.settings.effortScale = btn.dataset.val;
      const labels = { rir: 'RIR (Reps na reserva)', rpe: 'RPE (Esforço percebido)', off: 'Desativado' };
      showToast(`Escala de esforço: ${labels[btn.dataset.val] || btn.dataset.val}.`);
      store.persist({ render: true });
    } else if (act === 'orm-formula') {
      store.state.settings.oneRepMaxFormula = btn.dataset.val === 'brzycki' ? 'brzycki' : 'epley';
      showToast(`Fórmula de 1RM: ${btn.dataset.val === 'brzycki' ? 'Brzycki' : 'Epley'}.`);
      store.persist({ render: true });
    } else if (act === 'preset-rest') {
      store.state.settings.defaultRest = Number(btn.dataset.val);
      showToast(`Descanso padrão: ${store.state.settings.defaultRest}s.`);
      store.persist({ render: true });
    } else if (act === 'toggle') {
      const key = btn.dataset.key;
      store.state.settings[key] = !store.state.settings[key];
      showToast('Preferência salva!');
      store.persist({ render: true });
    } else if (act === 'test-sound') {
      playRestBeep();
      showToast('Som de teste reproduzido.');
    } else if (act === 'test-vibe') {
      if (triggerVibration([180, 80, 180])) showToast('Vibração disparada.');
      else showToast('Este aparelho/navegador não suporta vibração web.', true);
    } else if (act === 'share-backup') {
      const res = await shareBackupJSON(store.state);
      if (res.ok) {
        markBackupDone();
        showToast(res.method === 'share' ? 'Backup compartilhado!' : 'Backup JSON baixado!');
      }
    } else if (act === 'export') {
      exportBackupJSON(store.state);
      markBackupDone();
      showToast('Backup JSON baixado!');
    } else if (act === 'copy-backup') {
      const res = await copyBackupToClipboard(store.state);
      if (res.ok) {
        markBackupDone();
        showToast('Backup JSON copiado!');
      } else {
        showToast('Não foi possível copiar neste aparelho. Use Baixar JSON.', true);
      }
    } else if (act === 'import') {
      fileInput.click();
    } else if (act === 'paste-backup') {
      openPasteBackupModal({ onParsed: handleParsedBackup });
    } else if (act === 'export-csv') {
      if (!store.state.sessions.length) {
        showToast('Finalize pelo menos um treino antes de exportar CSV.', true);
        return;
      }
      const res = await exportSessionsCSV(store.state);
      if (res.ok) {
        showToast(res.method === 'share' ? 'Planilha CSV compartilhada!' : 'Planilha CSV baixada!');
      }
    } else if (act === 'import-csv') {
      csvFileInput?.click();
    } else if (act === 'create-snapshot') {
      await storage.saveSnapshot(store.state, {
        reason: 'manual',
        label: 'Ponto de restauração manual'
      });
      showToast('Ponto de restauração salvo!');
      refreshSnapshotsUI();
    } else if (act === 'restore-snapshot') {
      const snap = await storage.getSnapshot(btn.dataset.snapId);
      if (!snap || !snap.state) {
        showToast('Snapshot não encontrado.', true);
        return;
      }
      getModal().confirm({
        title: 'Restaurar ponto de recuperação?',
        message: `Restaurar "${snap.label}" (${formatSnapshotDate(snap.createdAt)}, ${snap.stats?.sessionsCount ?? 0} treino(s))? Um ponto do estado atual será salvo antes.`,
        confirmText: 'Restaurar agora',
        onConfirm: async () => {
          await storage.saveSnapshot(store.state, {
            reason: 'before_restore',
            label: 'Antes de restaurar snapshot'
          }).catch(() => {});
          clearStopwatches();
          restTimer.stop();
          store.ui.editingWorkoutId = null;
          store.ui.selectedProgressExercise = '';
          store.setState(snap.state, { render: true });
          showToast('Estado restaurado com sucesso!');
        }
      });
    } else if (act === 'check-update') {
      const curPwa = getPWAState();
      if (curPwa.updateAvailable && curPwa.updatePhase === 'ready') {
        applyPWAUpdate();
        return;
      }
      const res = await checkForPWAUpdates({ silent: false });
      if (res?.message) {
        showToast(res.message, res.status === 'error' || res.status === 'offline');
      }
    } else if (act === 'open-changelog') {
      store.setUI({ previousTab: TABS.SETTINGS, tab: TABS.CHANGELOG });
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (act === 'apk-info') {
      openApkGuideModal();
    } else if (act === 'start-tour') {
      startOnboardingTour();
    } else if (act === 'restore-default') {
      getModal().confirm({
        title: 'Adicionar ficha padrão PPL + Upper/Lower?',
        message: 'Será criada uma nova ficha com o plano Push/Pull/Legs + Upper/Lower (5x Low Volume) e ela ficará ativa. Suas fichas atuais e histórico serão mantidos.',
        confirmText: 'Restaurar ficha padrão',
        onConfirm: () => {
          const workouts = createDefaultWorkouts().map((w) => ({
            ...w,
            id: uid('w'),
            exercises: w.exercises.map((ex) => ({ ...ex, id: uid('ex') }))
          }));
          const restored = {
            id: uid('plan'),
            name: DEFAULT_PLAN_NAME,
            updatedAt: new Date().toISOString(),
            restDays: createDefaultRestDays(),
            workouts
          };
          store.state.plans.push(restored);
          store.state.activePlanId = restored.id;
          store.state.exerciseLibrary = buildLibraryFromWorkouts(workouts, store.state.exerciseLibrary);
          store.ui.tab = TABS.PLANS;
          showToast('Ficha padrão restaurada!');
          store.persist({ render: true });
        }
      });
    } else if (act === 'wipe') {
      getModal().confirm({
        title: 'Apagar TODOS os dados?',
        message: 'Esta ação limpa suas fichas, treinos e histórico atual (um ponto de segurança automático será salvo no Cofre Local antes de apagar).',
        confirmText: 'Apagar tudo',
        danger: true,
        onConfirm: async () => {
          clearStopwatches();
          restTimer.stop();
          await store.resetAll();
          showToast('Dados apagados. Você ainda pode recuperar no Cofre Local.');
        }
      });
    }
  };

  fileInput.addEventListener('change', onFileChange);
  csvFileInput?.addEventListener('change', onCsvFileChange);
  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  return () => {
    destroyed = true;
    unsubscribePwa();
    fileInput.removeEventListener('change', onFileChange);
    csvFileInput?.removeEventListener('change', onCsvFileChange);
    container.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}
