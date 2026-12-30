import { DAY_NAMES_SHORT, WEEK_ORDER } from '../../core/constants.js';
import { store } from '../../core/store.js';
import { esc } from '../../utils/format.js';
import { uid } from '../../utils/id.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

export function openWorkoutFormModal(workoutId = null) {
  const modal = getModal();
  const workouts = store.getWorkouts();
  const existing = workoutId ? workouts.find((w) => w.id === workoutId) : null;
  const selectedDays = new Set(existing ? existing.days : []);

  const html = `
    <div class="modal-header">
      <h2 class="modal-title">${existing ? 'Editar treino' : 'Novo treino'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="workout-form">
      <div class="field">
        <label for="wf-name">Nome do treino</label>
        <input id="wf-name" type="text" class="input" required placeholder="Ex.: Push (Peito, Ombros e Tríceps)" value="${esc(existing?.name || '')}" />
      </div>
      <div class="field">
        <label>Dias da semana</label>
        <div class="day-pills" id="wf-days">
          ${WEEK_ORDER.map((d) => `
            <button type="button" class="day-pill ${selectedDays.has(d) ? 'selected' : ''}" data-day="${d}" aria-pressed="${selectedDays.has(d)}">${DAY_NAMES_SHORT[d]}</button>
          `).join('')}
        </div>
      </div>
      <div class="field">
        <label for="wf-notes">Observações (opcional)</label>
        <textarea id="wf-notes" class="textarea" placeholder="Ex.: Foco em progressão de carga">${esc(existing?.notes || '')}</textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar treino</button>
      </div>
    </form>
  `;

  modal.open(html, {
    onMount(sheet) {
      sheet.querySelectorAll('#wf-days .day-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          pill.classList.toggle('selected');
          pill.setAttribute('aria-pressed', String(pill.classList.contains('selected')));
        });
      });

      sheet.querySelector('#workout-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = sheet.querySelector('#wf-name').value.trim();
        if (!name) return;
        const days = Array.from(sheet.querySelectorAll('#wf-days .day-pill.selected')).map((el) => Number(el.dataset.day));
        const notes = sheet.querySelector('#wf-notes').value.trim();
        const plan = store.getActivePlan();

        if (existing) {
          existing.name = name;
          existing.days = days;
          existing.notes = notes;
          plan.updatedAt = new Date().toISOString();
          showToast('Treino atualizado!');
        } else {
          const newW = { id: uid('w'), name, days, notes, exercises: [] };
          plan.workouts.push(newW);
          plan.updatedAt = new Date().toISOString();
          store.ui.editingWorkoutId = newW.id;
          showToast('Treino criado! Agora adicione exercícios.');
        }

        modal.close();
        store.persist({ render: true });
      });
    }
  });
}
