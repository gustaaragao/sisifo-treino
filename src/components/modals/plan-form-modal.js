import { store } from '../../core/store.js';
import { esc } from '../../utils/format.js';
import { uid } from '../../utils/id.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

export function openPlanFormModal(renameMode = false) {
  const modal = getModal();
  const activePlan = store.getActivePlan();

  const html = `
    <div class="modal-header">
      <h2 class="modal-title">${renameMode ? 'Renomear ficha' : 'Salvar como nova ficha'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="plan-name-form">
      <div class="field">
        <label for="pf-name">Nome da ficha</label>
        <input id="pf-name" type="text" class="input" required placeholder="Ex.: Push Pull Legs, Hipertrofia Q2..." value="${esc(renameMode ? activePlan.name : `${activePlan.name} (cópia)`)}" />
      </div>
      ${!renameMode ? '<p class="text-xs text-muted mb-3">Salva uma cópia completa dos treinos e exercícios atuais para você alternar quando quiser.</p>' : ''}
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">${renameMode ? 'Salvar nome' : 'Salvar ficha'}</button>
      </div>
    </form>
  `;

  modal.open(html, {
    onMount(sheet) {
      sheet.querySelector('#plan-name-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = sheet.querySelector('#pf-name').value.trim();
        if (!name) return;

        if (renameMode) {
          activePlan.name = name;
          activePlan.updatedAt = new Date().toISOString();
          showToast('Ficha renomeada!');
        } else {
          const clonedWorkouts = JSON.parse(JSON.stringify(activePlan.workouts)).map((w) => ({
            ...w,
            id: uid('w'),
            exercises: (w.exercises || []).map((ex) => ({ ...ex, id: uid('ex') }))
          }));
          const newPlan = {
            id: uid('plan'),
            name,
            updatedAt: new Date().toISOString(),
            workouts: clonedWorkouts
          };
          store.state.plans.push(newPlan);
          store.state.activePlanId = newPlan.id;
          showToast(`Ficha "${name}" salva!`);
        }

        modal.close();
        store.persist({ render: true });
      });
    }
  });
}
