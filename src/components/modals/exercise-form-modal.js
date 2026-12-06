import { store } from '../../core/store.js';
import { esc } from '../../utils/format.js';
import { uid } from '../../utils/id.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

export function openExerciseFormModal(workoutId, exerciseId = null) {
  const modal = getModal();
  const workout = store.getWorkouts().find((w) => w.id === workoutId);
  if (!workout) return;

  const existing = exerciseId ? workout.exercises.find((e) => e.id === exerciseId) : null;
  const exType = existing?.type || 'strength';
  const durUnit = existing?.durationUnit || 's';

  const html = `
    <div class="modal-header">
      <h2 class="modal-title">${existing ? 'Editar exercício' : 'Adicionar exercício'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="exercise-form">
      <div class="field autocomplete-wrap">
        <label for="ef-name">Nome do exercício</label>
        <input id="ef-name" type="text" class="input" autocomplete="off" required placeholder="Digite ou escolha da biblioteca..." value="${esc(existing?.name || '')}" />
        <div id="ef-autocomplete" class="autocomplete-list" role="listbox"></div>
      </div>

      <div class="field">
        <label>Tipo de registro</label>
        <div class="segmented" style="margin-bottom:0;" id="ef-type-seg">
          <button type="button" class="segmented-btn ${exType === 'strength' ? 'active' : ''}" data-ex-type="strength">Carga e reps</button>
          <button type="button" class="segmented-btn ${exType === 'timed' ? 'active' : ''}" data-ex-type="timed">Cardio / Tempo</button>
        </div>
        <input type="hidden" id="ef-type" value="${esc(exType)}" />
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="ef-sets">Número de séries</label>
          <input id="ef-sets" type="number" inputmode="numeric" min="1" max="20" class="input tabular" required value="${esc(existing?.sets ?? 3)}" />
        </div>
        <div class="field">
          <label for="ef-reps" id="ef-reps-label">${exType === 'timed' ? 'Duração alvo' : 'Faixa de repetições'}</label>
          <input id="ef-reps" type="text" class="input" required placeholder="${exType === 'timed' ? 'Ex.: 25-35 min ou 45 s' : 'Ex.: 8-12'}" value="${esc(existing?.reps ?? (exType === 'timed' ? '30-60 s' : '8-12'))}" />
        </div>
      </div>

      <div class="grid-2">
        <div class="field" id="ef-dur-unit-wrap" style="display:${exType === 'timed' ? 'block' : 'none'};">
          <label for="ef-dur-unit">Unidade de tempo</label>
          <select id="ef-dur-unit" class="select">
            <option value="s" ${durUnit === 's' ? 'selected' : ''}>Segundos (s)</option>
            <option value="min" ${durUnit === 'min' ? 'selected' : ''}>Minutos (min)</option>
          </select>
        </div>
        <div class="field">
          <label for="ef-rest">Descanso (segundos)</label>
          <input id="ef-rest" type="number" inputmode="numeric" min="0" max="600" class="input tabular" required value="${esc(existing?.rest ?? store.state.settings.defaultRest ?? 90)}" />
        </div>
      </div>

      <div class="field">
        <label for="ef-notes">Observações (opcional)</label>
        <textarea id="ef-notes" class="textarea" placeholder="Ex.: Controle na descida, banco 30°...">${esc(existing?.notes || '')}</textarea>
      </div>

      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar exercício</button>
      </div>
    </form>
  `;

  modal.open(html, {
    onMount(sheet) {
      const nameInput = sheet.querySelector('#ef-name');
      const acList = sheet.querySelector('#ef-autocomplete');
      const typeInput = sheet.querySelector('#ef-type');
      const durWrap = sheet.querySelector('#ef-dur-unit-wrap');
      const durSelect = sheet.querySelector('#ef-dur-unit');
      const repsLabel = sheet.querySelector('#ef-reps-label');
      const repsInput = sheet.querySelector('#ef-reps');
      const restInput = sheet.querySelector('#ef-rest');

      const setTypeUI = (t) => {
        typeInput.value = t;
        sheet.querySelectorAll('#ef-type-seg .segmented-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.exType === t);
        });
        durWrap.style.display = t === 'timed' ? 'block' : 'none';
        repsLabel.textContent = t === 'timed' ? 'Duração alvo' : 'Faixa de repetições';
        repsInput.placeholder = t === 'timed' ? 'Ex.: 25-35 min ou 45 s' : 'Ex.: 8-12';
      };

      sheet.querySelectorAll('#ef-type-seg .segmented-btn').forEach((btn) => {
        btn.addEventListener('click', () => setTypeUI(btn.dataset.exType));
      });

      const renderSuggestions = (query) => {
        const q = query.trim().toLowerCase();
        const matches = store.state.exerciseLibrary
          .filter((item) => !q || item.name.toLowerCase().includes(q))
          .slice(0, 8);

        if (!matches.length) {
          acList.classList.remove('open');
          return;
        }

        acList.innerHTML = matches.map((item) => `
          <button type="button" class="autocomplete-option" data-ac-name="${esc(item.name)}" data-ac-type="${esc(item.type)}" data-ac-unit="${esc(item.durationUnit)}" data-ac-rest="${item.defaultRest}">
            <span>${esc(item.name)}</span>
            <span class="badge">${item.type === 'timed' ? `Tempo (${item.durationUnit})` : 'Força'}</span>
          </button>
        `).join('');
        acList.classList.add('open');
      };

      nameInput.addEventListener('focus', () => renderSuggestions(nameInput.value));
      nameInput.addEventListener('input', () => renderSuggestions(nameInput.value));
      nameInput.addEventListener('blur', () => {
        setTimeout(() => acList.classList.remove('open'), 160);
      });

      acList.addEventListener('click', (ev) => {
        const opt = ev.target.closest('.autocomplete-option');
        if (!opt) return;
        nameInput.value = opt.dataset.acName;
        setTypeUI(opt.dataset.acType);
        durSelect.value = opt.dataset.acUnit || 's';
        restInput.value = opt.dataset.acRest || store.state.settings.defaultRest;
        acList.classList.remove('open');
      });

      sheet.querySelector('#exercise-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          id: existing ? existing.id : uid('ex'),
          name: nameInput.value.trim(),
          type: typeInput.value === 'timed' ? 'timed' : 'strength',
          sets: Math.max(1, Number(sheet.querySelector('#ef-sets').value) || 1),
          reps: repsInput.value.trim() || '8-12',
          durationUnit: durSelect.value === 'min' ? 'min' : 's',
          rest: Math.max(0, Number(restInput.value) || 0),
          notes: sheet.querySelector('#ef-notes').value.trim()
        };
        if (!payload.name) return;

        if (existing) Object.assign(existing, payload);
        else workout.exercises.push(payload);

        store.registerExerciseInLibrary(payload);
        store.getActivePlan().updatedAt = new Date().toISOString();
        showToast(existing ? 'Exercício atualizado!' : 'Exercício adicionado!');
        modal.close();
        store.persist({ render: true });
      });
    }
  });
}
