import { APP_DOMAIN, TABS } from '../core/constants.js';
import { buildLibraryFromWorkouts, createDefaultWorkouts } from '../core/default-data.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import { showToast } from '../components/toast-stack.js';
import { exportBackupJSON, parseBackupJSON } from '../services/backup.js';
import { restTimer } from '../services/rest-timer.js';
import { clearStopwatches } from '../services/workout-session.js';
import { playRestBeep, triggerVibration } from '../utils/feedback.js';
import { esc, formatNumber } from '../utils/format.js';
import { uid } from '../utils/id.js';
import { applyPWAUpdate, checkForPWAUpdates, getPWAState } from '../utils/pwa.js';
import { convertWeight } from '../utils/workout-math.js';

export function mountSettingsView(container) {
  const s = store.state.settings;
  const pwa = getPWAState();

  container.innerHTML = `
    <header class="page-header">
      <div>
        <h1 class="page-title">Configurações</h1>
        <p class="page-subtitle">Preferências, som, vibração e backup offline</p>
      </div>
    </header>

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
      <div class="section-label"><span>Backup dos dados (JSON)</span></div>
      <p class="text-sm text-muted" style="margin:0 0 12px;">
        Seus treinos ficam salvos apenas neste aparelho (100% offline). Exporte um backup periodicamente para nunca perder seu histórico.
      </p>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" data-set-action="export">⬇ Exportar JSON</button>
        <button type="button" class="btn btn-secondary" data-set-action="import">⬆ Importar JSON</button>
      </div>
      <input id="settings-import-file" type="file" accept="application/json,.json" class="sr-only" />
    </section>

    <section class="card">
      <div class="section-label">
        <span>Aplicativo Offline e Atualizações</span>
        <span class="badge tabular">${esc(pwa.version)}</span>
      </div>
      <p class="text-sm text-muted" style="margin:0 0 12px;">
        ${pwa.isStandaloneFile
          ? `Modo arquivo único offline. Para receber atualizações automáticas no celular, instale o app em ${esc(APP_DOMAIN)}.`
          : `Instalado pela URL ${esc(APP_DOMAIN)}, o app funciona 100% offline e baixa novas versões automaticamente ao conectar à internet.`}
      </p>
      <div class="btn-row">
        ${!pwa.isStandaloneFile ? `
          <button type="button" class="btn btn-secondary" data-set-action="check-update">
            ${pwa.updateAvailable ? '↻ Instalar nova versão' : '↻ Verificar atualizações'}
          </button>
          <a class="btn btn-secondary" style="text-decoration:none;" href="./sisifo-treino-offline.html" download="sisifo-treino-offline.html">
            ⬇ Baixar cópia offline (.html)
          </a>
        ` : ''}
      </div>
    </section>

    <section class="card">
      <div class="section-label"><span>Gerenciamento de dados</span></div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" class="btn btn-secondary btn-block" data-set-action="restore-default">
          ↺ Adicionar ficha padrão Upper/Lower
        </button>
        <button type="button" class="btn btn-danger btn-block" data-set-action="wipe">
          🗑 Apagar todos os dados
        </button>
      </div>
    </section>
  `;

  const fileInput = container.querySelector('#settings-import-file');

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const candidate = parseBackupJSON(reader.result);
        const totalSessions = Array.isArray(candidate.sessions) ? candidate.sessions.length : 0;
        getModal().confirm({
          title: 'Importar backup JSON?',
          message: `O backup contém ${candidate.plans.length} ficha(s) e ${totalSessions} sessão(ões) no histórico. Os dados atuais neste aparelho serão substituídos.`,
          confirmText: 'Importar e substituir',
          onConfirm: () => {
            clearStopwatches();
            restTimer.stop();
            store.ui.editingWorkoutId = null;
            store.ui.selectedProgressExercise = '';
            store.ui.tab = TABS.HOME;
            store.setState(candidate, { render: true });
            showToast('Backup importado com sucesso!');
          }
        });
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

  const onClick = (e) => {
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
    } else if (act === 'export') {
      exportBackupJSON(store.state);
      showToast('Backup JSON exportado!');
    } else if (act === 'import') {
      fileInput.click();
    } else if (act === 'check-update') {
      if (getPWAState().updateAvailable) {
        applyPWAUpdate();
        return;
      }
      showToast('Verificando atualizações...');
      checkForPWAUpdates().then((res) => {
        showToast(res.message, res.status === 'error' || res.status === 'offline');
        if (res.status === 'update-available') store.notify('ui');
      });
    } else if (act === 'restore-default') {
      getModal().confirm({
        title: 'Adicionar ficha padrão Upper/Lower?',
        message: 'Será criada uma nova ficha com o plano Upper/Lower completo e ela ficará ativa. Suas fichas atuais e histórico serão mantidos.',
        confirmText: 'Restaurar ficha padrão',
        onConfirm: () => {
          const workouts = createDefaultWorkouts().map((w) => ({
            ...w,
            id: uid('w'),
            exercises: w.exercises.map((ex) => ({ ...ex, id: uid('ex') }))
          }));
          const restored = {
            id: uid('plan'),
            name: 'Upper/Lower 6x (Padrão)',
            updatedAt: new Date().toISOString(),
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
        message: 'Esta ação apaga permanentemente todas as suas fichas, treinos, biblioteca e todo o histórico de sessões. Recomendamos exportar um backup JSON antes.',
        confirmText: 'Apagar tudo permanentemente',
        danger: true,
        onConfirm: async () => {
          clearStopwatches();
          restTimer.stop();
          await store.resetAll();
          showToast('Todos os dados foram apagados e o plano inicial foi recarregado.');
        }
      });
    }
  };

  fileInput.addEventListener('change', onFileChange);
  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  return () => {
    fileInput.removeEventListener('change', onFileChange);
    container.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}
