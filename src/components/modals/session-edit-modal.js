import { store } from '../../core/store.js';
import { esc, toDateInputValue } from '../../utils/format.js';
import { recalculateSessionPRs } from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

export function openSessionEditModal(sessionId) {
  const modal = getModal();
  const sess = store.state.sessions.find((s) => s.id === sessionId);
  if (!sess) return;

  const sessUnit = sess.unit || store.state.settings.unit;

  const html = `
    <div class="modal-header">
      <h2 class="modal-title">Editar sessão</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="edit-session-form">
      <div class="field">
        <label for="es-name">Nome do treino</label>
        <input id="es-name" type="text" class="input" required value="${esc(sess.workoutName)}" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="es-date">Data</label>
          <input id="es-date" type="date" class="input" required value="${esc(toDateInputValue(sess.finishedAt || sess.startedAt))}" />
        </div>
        <div class="field">
          <label for="es-dur">Duração (minutos)</label>
          <input id="es-dur" type="number" inputmode="numeric" min="1" class="input tabular" required value="${Math.max(1, Math.round((sess.durationSeconds || 60) / 60))}" />
        </div>
      </div>
      <div class="field">
        <label for="es-notes">Observações da sessão</label>
        <textarea id="es-notes" class="textarea" style="min-height:56px;" placeholder="Ex.: dormi bem, treino intenso...">${esc(sess.notes || '')}</textarea>
      </div>
      <div class="divider"></div>
      <div class="section-label"><span>Séries registradas (${esc(sessUnit)})</span></div>
      ${(sess.exercises || []).map((ex, exIdx) => `
        <div class="card" style="background:var(--bg-surface);padding:10px;margin-bottom:10px;">
          <div style="font-weight:700;margin-bottom:8px;">${esc(ex.name)}</div>
          ${(ex.sets || []).map((st, setIdx) => `
            <div style="display:grid;grid-template-columns:36px 1fr ${ex.type === 'timed' ? '' : '1fr '}44px;gap:6px;align-items:center;margin-bottom:6px;">
              <span class="text-xs text-muted">#${setIdx + 1}</span>
              ${ex.type === 'timed' ? `
                <input type="number" inputmode="decimal" step="any" min="0" class="input tabular" style="min-height:44px;" data-es-ex="${exIdx}" data-es-set="${setIdx}" data-es-field="duration" value="${esc(st.duration)}" aria-label="Duração" />
              ` : `
                <input type="number" inputmode="decimal" step="any" min="0" class="input tabular" style="min-height:44px;" data-es-ex="${exIdx}" data-es-set="${setIdx}" data-es-field="weight" value="${esc(st.weight)}" aria-label="Carga" />
                <input type="number" inputmode="numeric" min="0" class="input tabular" style="min-height:44px;" data-es-ex="${exIdx}" data-es-set="${setIdx}" data-es-field="reps" value="${esc(st.reps)}" aria-label="Repetições" />
              `}
              <input type="checkbox" style="width:24px;height:24px;justify-self:center;accent-color:var(--primary);" data-es-ex="${exIdx}" data-es-set="${setIdx}" data-es-field="completed" ${st.completed ? 'checked' : ''} aria-label="Concluída" />
            </div>
          `).join('')}
        </div>
      `).join('')}
      <div class="btn-row mt-2">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar alterações</button>
      </div>
    </form>
  `;

  modal.open(html, {
    onMount(sheet) {
      sheet.querySelector('#edit-session-form').addEventListener('submit', (e) => {
        e.preventDefault();
        sess.workoutName = sheet.querySelector('#es-name').value.trim() || sess.workoutName;

        const dateVal = sheet.querySelector('#es-date').value;
        const currentDateStr = toDateInputValue(sess.finishedAt || sess.startedAt);
        if (dateVal && dateVal !== currentDateStr) {
          const oldDate = new Date(sess.finishedAt || sess.startedAt);
          const validOld = !Number.isNaN(oldDate.getTime());
          const hours = validOld ? oldDate.getHours() : 12;
          const minsOld = validOld ? oldDate.getMinutes() : 0;
          const secsOld = validOld ? oldDate.getSeconds() : 0;
          const msOld = validOld ? oldDate.getMilliseconds() : 0;
          const [y, m, d] = dateVal.split('-').map(Number);
          if (y && m && d) {
            sess.finishedAt = new Date(y, m - 1, d, hours, minsOld, secsOld, msOld).toISOString();
          }
        }

        const mins = Math.max(1, Number(sheet.querySelector('#es-dur').value) || 1);
        sess.durationSeconds = mins * 60;
        sess.notes = (sheet.querySelector('#es-notes')?.value || '').trim();

        sheet.querySelectorAll('[data-es-field]').forEach((el) => {
          const exIdx = Number(el.dataset.esEx);
          const setIdx = Number(el.dataset.esSet);
          const field = el.dataset.esField;
          const st = sess.exercises[exIdx]?.sets[setIdx];
          if (!st) return;
          if (field === 'completed') st.completed = el.checked;
          else st[field] = Math.max(0, Number(el.value) || 0);
        });

        recalculateSessionPRs(store.state.sessions, sess, {
          formula: store.state.settings.oneRepMaxFormula || 'epley'
        });

        store.state.sessions.sort((a, b) => new Date(b.finishedAt || b.startedAt) - new Date(a.finishedAt || a.startedAt));
        showToast('Sessão e recordes atualizados!');
        modal.close();
        store.persist({ render: true });
      });
    }
  });
}
