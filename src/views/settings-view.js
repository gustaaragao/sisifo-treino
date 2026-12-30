import { APP_DOMAIN, TABS } from '../core/constants.js';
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
import { restTimer } from '../services/rest-timer.js';
import { clearStopwatches } from '../services/workout-session.js';
import { playRestBeep, triggerVibration } from '../utils/feedback.js';
import { esc, formatDateShort, formatNumber, formatTimeHM } from '../utils/format.js';
import { uid } from '../utils/id.js';
import {
  applyPWAUpdate,
  checkForPWAUpdates,
  getPWAState,
  promptPWAInstall,
  subscribePWA
} from '../utils/pwa.js';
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
  if (mode === 'twa') return 'APK Android (TWA)';
  if (mode === 'installed') return 'App instalado (PWA)';
  if (mode === 'standalone-file') return 'Arquivo offline';
  return 'Navegador';
}

function openInstallGuideModal(pwa) {
  const modal = getModal();
  const isIOS = pwa.platform === 'ios';

  const body = isIOS
    ? `
      <p class="text-sm text-muted" style="margin:0 0 12px;">
        No iPhone/iPad, o app é instalado direto pelo Safari e funciona 100% offline em tela cheia:
      </p>
      <ol class="instruction-list" style="margin-bottom:14px;">
        ${!pwa.isIOSSafari ? `<li>Abra <strong>${esc(APP_DOMAIN)}</strong> no navegador <strong>Safari</strong>.</li>` : ''}
        <li>Toque no ícone <strong>Compartilhar</strong> (quadrado com seta para cima) na barra inferior.</li>
        <li>Role e toque em <strong>Adicionar à Tela de Início</strong>.</li>
        <li>Confirme em <strong>Adicionar</strong>.</li>
      </ol>
    `
    : `
      <p class="text-sm text-muted" style="margin:0 0 12px;">
        Você pode instalar o <strong>Sísifo Treino</strong> no Android de duas formas — ambas funcionam 100% offline e recebem atualizações automáticas pelo botão de atualizar:
      </p>
      <div class="detail-section" style="margin-bottom:10px;">
        <div style="font-weight:700;font-size:0.92rem;margin-bottom:4px;">1. Pelo Chrome (WebAPK — mais rápido)</div>
        <p class="text-xs text-muted" style="margin:0;line-height:1.45;">
          Toque no menu <strong>⋮</strong> do Chrome e escolha <strong>Instalar aplicativo</strong> (ou <em>Adicionar à tela inicial</em>).
        </p>
      </div>
      <div class="detail-section" style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.92rem;margin-bottom:4px;">2. Arquivo APK Android (TWA)</div>
        <p class="text-xs text-muted" style="margin:0;line-height:1.45;">
          O repositório possui o workflow <code>Build Android APK (TWA)</code> no GitHub Actions. Ao executá-lo (ou criar uma tag <code>v*</code>), o arquivo <code>sisifo-treino.apk</code> é gerado automaticamente em <strong>Releases</strong> pronto para instalar no celular — e atualizações futuras do app web entram pelo botão <strong>Buscar atualizações</strong> sem reinstalar o APK.
        </p>
      </div>
    `;

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">${isIOS ? 'Instalar no iPhone / iPad' : 'Instalar no Android / APK'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    ${body}
    <button type="button" class="btn btn-primary btn-block" data-modal-action="close">Entendi</button>
  `);
}

function renderPwaCardContent(pwa) {
  const isBusy = pwa.updatePhase === 'checking' || pwa.updatePhase === 'downloading' || pwa.updatePhase === 'applying';
  let updateLabel = '↻ Buscar e instalar atualizações';
  let updateBtnClass = 'btn-secondary';

  if (pwa.updatePhase === 'checking') {
    updateLabel = '◌ Buscando alterações...';
  } else if (pwa.updatePhase === 'downloading') {
    updateLabel = '⬇ Baixando nova versão...';
  } else if (pwa.updatePhase === 'applying') {
    updateLabel = '↻ Aplicando e recarregando...';
    updateBtnClass = 'btn-primary';
  } else if (pwa.updateAvailable || pwa.updatePhase === 'ready') {
    updateLabel = pwa.remoteVersion
      ? `✓ Instalar nova versão (${pwa.remoteVersion})`
      : '✓ Instalar nova versão';
    updateBtnClass = 'btn-primary';
  } else if (!pwa.online) {
    updateLabel = '○ Conecte à internet para atualizar';
  }

  const versionDisplay = pwa.remoteVersion && pwa.remoteVersion !== pwa.version && pwa.updateAvailable
    ? `${pwa.version} → ${pwa.remoteVersion}`
    : pwa.version;

  const builtAtLabel = pwa.builtAt ? `Build ${formatSnapshotDate(pwa.builtAt)}` : '';
  const isInstalled = pwa.installMode === 'installed' || pwa.installMode === 'twa';

  return `
    <div class="section-label">
      <span>Aplicativo, APK e Atualizações</span>
      <span class="badge tabular">${esc(versionDisplay)}</span>
    </div>

    <div class="pwa-meta-row">
      <span class="badge ${pwa.online ? 'badge-primary' : ''}">${pwa.online ? '● Online' : '○ Offline'}</span>
      <span class="badge">${esc(getInstallModeLabel(pwa.installMode))}</span>
      ${builtAtLabel ? `<span class="badge tabular">${esc(builtAtLabel)}</span>` : ''}
    </div>

    <p class="text-sm text-muted" style="margin:0 0 12px;">
      ${pwa.isStandaloneFile
        ? `Modo arquivo único offline. Para instalar como app/APK e receber atualizações com 1 toque, acesse ${esc(APP_DOMAIN)}.`
        : `Tanto instalado pelo Chrome quanto pelo APK Android (TWA), o app funciona 100% offline e busca novas versões sem apagar seus treinos.`}
    </p>

    ${!pwa.isStandaloneFile ? `
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
        ${!isInstalled ? `
          <button type="button" class="btn btn-primary btn-block" data-set-action="install-app">
            📲 ${pwa.canPromptInstall ? 'Instalar app no celular' : (pwa.platform === 'ios' ? 'Como instalar no iPhone' : 'Instalar no celular / APK')}
          </button>
        ` : ''}
        <button type="button" class="btn ${updateBtnClass} btn-block" data-set-action="check-update" ${isBusy || !pwa.online ? 'disabled' : ''} aria-busy="${isBusy ? 'true' : 'false'}">
          ${esc(updateLabel)}
        </button>
      </div>

      ${pwa.statusMessage ? `<div class="pwa-status-text text-xs text-muted" role="status" aria-live="polite">${esc(pwa.statusMessage)}</div>` : ''}

      <div class="btn-row mt-2">
        <a class="btn btn-secondary btn-sm" style="text-decoration:none;" href="./sisifo-treino-offline.html" download="sisifo-treino-offline.html">
          ⬇ Cópia offline (.html)
        </a>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="apk-info">
          🤖 Sobre o APK Android
        </button>
      </div>
    ` : ''}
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
        <p class="page-subtitle">Preferências, backups, APK e atualizações</p>
      </div>
    </header>

    <section class="card" id="settings-pwa-card">
      ${renderPwaCardContent(pwa)}
    </section>

    <section class="card">
      <div class="section-label">
        <span>Backup e Exportação</span>
        <span class="badge tabular">${store.state.sessions.length} treino(s)</span>
      </div>

      <div class="backup-health backup-health--${esc(health.level)}">
        <div class="backup-health-title">${esc(health.title)}</div>
        <div class="text-xs text-muted">${esc(health.subtitle)} · ${esc(lastBackupText)}</div>
      </div>

      <button type="button" class="btn btn-primary btn-block mb-2" data-set-action="share-backup">
        📤 Compartilhar backup (Drive / WhatsApp)
      </button>

      <div class="backup-actions-grid mb-2">
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="export">⬇ Baixar JSON</button>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="copy-backup">📋 Copiar JSON</button>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="import">⬆ Importar arquivo</button>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="paste-backup">📥 Colar JSON</button>
      </div>

      <div class="backup-actions-grid">
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="export-csv">
          📊 Exportar CSV
        </button>
        <button type="button" class="btn btn-secondary btn-sm" data-set-action="import-csv">
          📥 Importar CSV (Strong/Hevy)
        </button>
      </div>

      <input id="settings-import-file" type="file" accept="application/json,.json,text/plain,.txt" class="sr-only" />
      <input id="settings-import-csv-file" type="file" accept=".csv,text/csv,text/plain" class="sr-only" />
    </section>

    <section class="card" id="settings-snapshots-card">
      <div class="section-label">
        <span>Cofre local (Auto-Snapshots)</span>
        <span class="badge" id="storage-persist-badge">Carregando...</span>
      </div>
      <p class="text-xs text-muted" style="margin:0 0 10px;">
        O app salva automaticamente pontos de restauração locais a cada treino concluído e antes de importar ou apagar dados.
      </p>
      <div id="snapshots-list-wrap" class="snapshot-list">
        <div class="text-xs text-muted">Carregando pontos de restauração...</div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm btn-block mt-2" data-set-action="create-snapshot">
        📸 Criar ponto de restauração agora
      </button>
    </section>

    <section class="card">
      <div class="section-label"><span>Unidades e incremento</span></div>
      <div class="field">
        <label>Unidade de peso</label>
        <div class="segmented" style="margin-bottom:0;">
          <button type="button" class="segmented-btn ${s.unit === 'kg' ? 'active' : ''}" data-set-action="unit" data-val="kg">Quilos (kg)</button>
          <button type="button" class="segmented-btn ${s.unit === 'lb' ? 'active' : ''}" data-set-action="unit" data-val="lb">Libras (lb)</button>
        </div>
      </div>

      <div class="field">
        <label>Passo dos botões − / + de carga</label>
        <div class="segmented" style="margin-bottom:0;">
          <button type="button" class="segmented-btn ${s.weightStep === 1 ? 'active' : ''}" data-set-action="step" data-val="1">1 ${esc(s.unit)}</button>
          <button type="button" class="segmented-btn ${s.weightStep === 2.5 ? 'active' : ''}" data-set-action="step" data-val="2.5">2,5 ${esc(s.unit)}</button>
          <button type="button" class="segmented-btn ${s.weightStep === 5 ? 'active' : ''}" data-set-action="step" data-val="5">5 ${esc(s.unit)}</button>
        </div>
      </div>

      <div class="field">
        <label>Escala de esforço por série</label>
        <div class="segmented" style="margin-bottom:0;">
          <button type="button" class="segmented-btn ${(s.effortScale || 'rir') === 'rir' ? 'active' : ''}" data-set-action="effort-scale" data-val="rir">RIR</button>
          <button type="button" class="segmented-btn ${s.effortScale === 'rpe' ? 'active' : ''}" data-set-action="effort-scale" data-val="rpe">RPE</button>
          <button type="button" class="segmented-btn ${s.effortScale === 'off' ? 'active' : ''}" data-set-action="effort-scale" data-val="off">Desativado</button>
        </div>
      </div>

      <div class="field">
        <label>Fórmula de 1RM estimado</label>
        <div class="segmented" style="margin-bottom:0;">
          <button type="button" class="segmented-btn ${(s.oneRepMaxFormula || 'epley') === 'epley' ? 'active' : ''}" data-set-action="orm-formula" data-val="epley">Epley (Padrão)</button>
          <button type="button" class="segmented-btn ${s.oneRepMaxFormula === 'brzycki' ? 'active' : ''}" data-set-action="orm-formula" data-val="brzycki">Brzycki</button>
        </div>
      </div>

      <div class="field" style="margin-bottom:0;">
        <label for="default-rest-input">Descanso padrão (segundos)</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <input id="default-rest-input" type="number" inputmode="numeric" min="10" max="600" class="input tabular" value="${esc(s.defaultRest)}" />
          <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="60">60s</button>
          <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="90">90s</button>
          <button type="button" class="btn btn-secondary btn-sm" data-set-action="preset-rest" data-val="120">120s</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="section-label"><span>Alertas do cronômetro de descanso</span></div>
      <div class="switch-row">
        <div>
          <div style="font-weight:700;">Som ao terminar descanso</div>
          <div class="text-xs text-muted">Bipe suave gerado localmente</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm" data-set-action="test-sound">Testar</button>
          <button type="button" class="switch ${s.soundEnabled ? 'on' : ''}" role="switch" aria-checked="${s.soundEnabled}" aria-label="Ativar ou desativar som" data-set-action="toggle" data-key="soundEnabled"></button>
        </div>
      </div>
      <div class="switch-row">
        <div>
          <div style="font-weight:700;">Vibração ao terminar descanso</div>
          <div class="text-xs text-muted">Suportado na maioria dos celulares Android</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm" data-set-action="test-vibe">Testar</button>
          <button type="button" class="switch ${s.vibrationEnabled ? 'on' : ''}" role="switch" aria-checked="${s.vibrationEnabled}" aria-label="Ativar ou desativar vibração" data-set-action="toggle" data-key="vibrationEnabled"></button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="section-label"><span>Gerenciamento de dados</span></div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" class="btn btn-secondary btn-block" data-set-action="restore-default">
          ↺ Adicionar ficha padrão PPL + Upper/Lower
        </button>
        <button type="button" class="btn btn-danger btn-block" data-set-action="wipe">
          🗑 Apagar todos os dados
        </button>
      </div>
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
        ? '✓ Armazenamento persistente'
        : `${snaps.length} salvo(s)`;
    }

    if (!snapshotsWrap) return;
    if (!snaps.length) {
      snapshotsWrap.innerHTML = `<div class="text-xs text-muted">Nenhum ponto de restauração salvo ainda. Conclua um treino ou clique no botão abaixo.</div>`;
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
    pwaCard.innerHTML = renderPwaCardContent(nextPwa);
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
          message: `Foram detectadas ${parsed.sessions.length} sessão(ões) (${parsed.rowsImported} séries). Elas serão mescladas ao seu histórico sem apagar treinos existentes (um snapshot automático será criado antes).`,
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
        showToast('Backup JSON copiado! Cole no WhatsApp, Drive ou Notas.');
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
      showToast('Ponto de restauração salvo no aparelho!');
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
    } else if (act === 'install-app') {
      const curPwa = getPWAState();
      if (curPwa.canPromptInstall) {
        const res = await promptPWAInstall();
        if (res.outcome === 'accepted') {
          showToast('Sísifo Treino instalado no aparelho!');
        }
      } else {
        openInstallGuideModal(curPwa);
      }
    } else if (act === 'apk-info') {
      openInstallGuideModal({ ...getPWAState(), platform: 'android' });
    } else if (act === 'check-update') {
      const curPwa = getPWAState();
      if (curPwa.updateAvailable && curPwa.updatePhase === 'ready') {
        applyPWAUpdate();
        return;
      }
      const res = await checkForPWAUpdates({ autoApply: true });
      if (res.status !== 'applying') {
        showToast(res.message, res.status === 'error' || res.status === 'offline');
      }
    } else if (act === 'restore-default') {
      getModal().confirm({
        title: 'Adicionar ficha padrão PPL + Upper/Lower?',
        message: 'Será criada uma nova ficha com o plano Push/Pull/Legs + Upper/Lower (5x Low Volume) completo e ela ficará ativa. Suas fichas atuais e histórico serão mantidos.',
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
          showToast('Dados apagados. Você ainda pode recuperar no Cofre Local em Configurações.');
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
