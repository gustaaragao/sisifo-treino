import { analyzeBackupImport, parseBackupJSON, readBackupFromClipboard } from '../../services/backup.js';
import { esc } from '../../utils/format.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

/**
 * Abre modal para colar backup JSON da área de transferência (útil em APK/WebView
 * ou quando o backup foi salvo no WhatsApp/Notas).
 */
export function openPasteBackupModal({ onParsed }) {
  const modal = getModal();

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Colar backup JSON</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <p class="text-sm text-muted" style="margin:0 0 10px;">
      Cole o texto do backup copiado do WhatsApp, Google Keep, Notas ou outro aparelho.
    </p>
    <div class="mb-2">
      <button type="button" class="btn btn-secondary btn-sm btn-block" id="paste-clipboard-btn">
        📋 Colar da área de transferência
      </button>
    </div>
    <div class="field">
      <label for="paste-backup-textarea">Conteúdo JSON</label>
      <textarea id="paste-backup-textarea" class="textarea textarea-backup" placeholder='{"app":"Sísifo Treino","data":{...}}'></textarea>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
      <button type="button" class="btn btn-primary" id="paste-backup-analyze-btn">Continuar</button>
    </div>
  `, {
    onMount(sheet) {
      const ta = sheet.querySelector('#paste-backup-textarea');
      const clipBtn = sheet.querySelector('#paste-clipboard-btn');
      const analyzeBtn = sheet.querySelector('#paste-backup-analyze-btn');

      clipBtn.addEventListener('click', async () => {
        try {
          const text = await readBackupFromClipboard();
          if (text) {
            ta.value = text;
            showToast('Conteúdo colado!');
          } else {
            showToast('Área de transferência vazia.', true);
          }
        } catch (err) {
          showToast(err.message || 'Toque e segure no campo para colar manualmente.', true);
          ta.focus();
        }
      });

      analyzeBtn.addEventListener('click', () => {
        try {
          const candidate = parseBackupJSON(ta.value);
          modal.close();
          if (typeof onParsed === 'function') onParsed(candidate);
        } catch (err) {
          showToast(err.message || 'JSON inválido.', true);
        }
      });
    }
  });
}

/**
 * Abre modal de escolha inteligente de importação:
 * Mesclar (recomendado — preserva histórico e fichas editadas) vs. Substituir tudo.
 */
export function openBackupImportChoiceModal({ currentState, incomingState, onMerge, onReplace }) {
  const modal = getModal();
  const info = analyzeBackupImport(currentState, incomingState);

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">Como deseja importar este backup?</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>

    <div class="stat-grid mb-3">
      <div class="stat-box">
        <span class="stat-label">Fichas no arquivo</span>
        <span class="stat-value tabular">${info.incomingTotalPlans}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">Treinos no arquivo</span>
        <span class="stat-value tabular">${info.incomingTotalSessions}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">Treinos novos</span>
        <span class="stat-value tabular" style="color:var(--primary);">+${info.newSessions}</span>
      </div>
    </div>

    <div class="detail-section" style="margin-bottom:12px;">
      <div style="font-weight:700;font-size:0.9rem;margin-bottom:4px;">Resumo ao mesclar</div>
      <p class="text-xs text-muted" style="margin:0;line-height:1.45;">
        • <strong>+${info.newSessions}</strong> treino(s) inédito(s) serão adicionados ao seu histórico atual (${info.existingSessions} duplicado(s) ignorado(s)).<br />
        • <strong>${info.newPlans}</strong> ficha(s) nova(s) adicionada(s)${info.conflictingPlans > 0 ? ` e <strong>${info.conflictingPlans}</strong> ficha(s) diferente(s) salvas como cópia "(Importada)" sem apagar a sua` : ''}.<br />
        • Um ponto de restauração automático será criado antes da importação.
      </p>
    </div>

    <div style="display:flex;flex-direction:column;gap:8px;">
      <button type="button" class="btn btn-primary btn-block" id="import-choice-merge">
        🔀 Mesclar com meus dados (Recomendado)
      </button>
      <button type="button" class="btn btn-danger btn-block" id="import-choice-replace">
        ↻ Substituir todos os dados deste aparelho
      </button>
      <button type="button" class="btn btn-secondary btn-block" data-modal-action="close">
        Cancelar
      </button>
    </div>
  `, {
    onMount(sheet) {
      sheet.querySelector('#import-choice-merge').addEventListener('click', () => {
        modal.close();
        if (typeof onMerge === 'function') onMerge();
      });
      sheet.querySelector('#import-choice-replace').addEventListener('click', () => {
        modal.close();
        if (typeof onReplace === 'function') onReplace();
      });
    }
  });
}
