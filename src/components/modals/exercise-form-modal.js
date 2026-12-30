import { EQUIPMENT_TYPES, MUSCLE_GROUPS } from '../../core/exercise-catalog.js';
import { store } from '../../core/store.js';
import {
  formatExerciseMetaLine,
  resolveExerciseMetadata,
  searchCatalog
} from '../../utils/catalog-query.js';
import { esc } from '../../utils/format.js';
import { uid } from '../../utils/id.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';
import { openExercisePickerModal } from './exercise-picker-modal.js';

export function openExerciseFormModal(workoutId, exerciseId = null, prefill = null) {
  const modal = getModal();
  const workout = store.getWorkouts().find((w) => w.id === workoutId);
  if (!workout) return;

  const existing = exerciseId ? workout.exercises.find((e) => e.id === exerciseId) : null;
  const source = prefill || existing || {};
  const resolved = source.name ? resolveExerciseMetadata(source, store.state.exerciseLibrary) : null;

  const initialName = source.name || '';
  const exType = source.type || resolved?.type || 'strength';
  const durUnit = source.durationUnit || resolved?.durationUnit || 's';
  const initialSets = existing?.sets ?? prefill?.sets ?? (exType === 'timed' ? 1 : 3);
  const initialReps = existing?.reps ?? prefill?.reps ?? (exType === 'timed' ? (durUnit === 'min' ? '20-30 min' : '30-60 s') : '8-12');
  const initialRest = source.rest ?? source.defaultRest ?? resolved?.defaultRest ?? store.state.settings.defaultRest ?? 90;
  const initialNotes = existing?.notes ?? prefill?.notes ?? '';
  const initialCatalogId = source.catalogId || resolved?.catalogId || '';
  const initialMuscle = source.primaryMuscle || resolved?.primaryMuscle || '';
  const initialEquipment = source.equipment || resolved?.equipment || '';
  let secondaryMuscles = Array.isArray(source.secondaryMuscles)
    ? source.secondaryMuscles
    : (Array.isArray(resolved?.secondaryMuscles) ? resolved.secondaryMuscles : []);

  const muscleOptions = Object.values(MUSCLE_GROUPS);
  const equipmentOptions = Object.values(EQUIPMENT_TYPES);

  const html = `
    <div class="modal-header">
      <h2 class="modal-title">${existing ? 'Editar exercício' : 'Adicionar exercício'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="exercise-form">
      <div class="mb-3">
        <button type="button" class="btn btn-secondary btn-block btn-sm" id="ef-open-picker">
          📚 Explorar biblioteca com filtros e guia visual
        </button>
      </div>

      <div class="field autocomplete-wrap">
        <label for="ef-name">Nome do exercício</label>
        <input id="ef-name" type="text" class="input" autocomplete="off" required placeholder="Digite ou escolha da biblioteca..." value="${esc(initialName)}" />
        <input type="hidden" id="ef-catalog-id" value="${esc(initialCatalogId)}" />
        <div id="ef-autocomplete" class="autocomplete-list" role="listbox"></div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="ef-muscle">Grupo muscular</label>
          <select id="ef-muscle" class="select">
            <option value="">Não definido</option>
            ${muscleOptions.map((m) => `
              <option value="${esc(m.id)}" ${m.id === initialMuscle ? 'selected' : ''}>${esc(m.label)}</option>
            `).join('')}
          </select>
        </div>
        <div class="field">
          <label for="ef-equipment">Equipamento</label>
          <select id="ef-equipment" class="select">
            <option value="">Não definido</option>
            ${equipmentOptions.map((eq) => `
              <option value="${esc(eq.id)}" ${eq.id === initialEquipment ? 'selected' : ''}>${esc(eq.label)}</option>
            `).join('')}
          </select>
        </div>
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
          <input id="ef-sets" type="number" inputmode="numeric" min="1" max="20" class="input tabular" required value="${esc(initialSets)}" />
        </div>
        <div class="field">
          <label for="ef-reps" id="ef-reps-label">${exType === 'timed' ? 'Duração alvo' : 'Faixa de repetições'}</label>
          <input id="ef-reps" type="text" class="input" required placeholder="${exType === 'timed' ? 'Ex.: 25-35 min ou 45 s' : 'Ex.: 8-12'}" value="${esc(initialReps)}" />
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
          <input id="ef-rest" type="number" inputmode="numeric" min="0" max="600" class="input tabular" required value="${esc(initialRest)}" />
        </div>
      </div>

      <div class="field">
        <label for="ef-notes">Observações (opcional)</label>
        <textarea id="ef-notes" class="textarea" placeholder="Ex.: Controle na descida, banco 30°...">${esc(initialNotes)}</textarea>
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
      const catalogIdInput = sheet.querySelector('#ef-catalog-id');
      const muscleSelect = sheet.querySelector('#ef-muscle');
      const equipmentSelect = sheet.querySelector('#ef-equipment');
      const acList = sheet.querySelector('#ef-autocomplete');
      const typeInput = sheet.querySelector('#ef-type');
      const durWrap = sheet.querySelector('#ef-dur-unit-wrap');
      const durSelect = sheet.querySelector('#ef-dur-unit');
      const repsLabel = sheet.querySelector('#ef-reps-label');
      const repsInput = sheet.querySelector('#ef-reps');
      const restInput = sheet.querySelector('#ef-rest');
      const setsInput = sheet.querySelector('#ef-sets');
      const notesInput = sheet.querySelector('#ef-notes');
      const openPickerBtn = sheet.querySelector('#ef-open-picker');

      let lastSuggestions = [];

      const setTypeUI = (t) => {
        typeInput.value = t;
        sheet.querySelectorAll('#ef-type-seg .segmented-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.exType === t);
        });
        durWrap.style.display = t === 'timed' ? 'block' : 'none';
        repsLabel.textContent = t === 'timed' ? 'Duração alvo' : 'Faixa de repetições';
        repsInput.placeholder = t === 'timed' ? 'Ex.: 25-35 min ou 45 s' : 'Ex.: 8-12';
      };

      const applySelectedExercise = (item) => {
        nameInput.value = item.name;
        catalogIdInput.value = item.catalogId || item.id || '';
        setTypeUI(item.type === 'timed' ? 'timed' : 'strength');
        durSelect.value = item.durationUnit === 'min' ? 'min' : 's';
        restInput.value = item.defaultRest || store.state.settings.defaultRest || 90;
        if (item.primaryMuscle) muscleSelect.value = item.primaryMuscle;
        if (item.equipment) equipmentSelect.value = item.equipment;
        secondaryMuscles = Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles : [];
        if (!existing) {
          if (item.type === 'timed') {
            repsInput.value = item.durationUnit === 'min' ? '20-30 min' : '30-60 s';
          } else if (repsInput.value.includes('min') || repsInput.value.includes(' s')) {
            repsInput.value = '8-12';
          }
        }
      };

      sheet.querySelectorAll('#ef-type-seg .segmented-btn').forEach((btn) => {
        btn.addEventListener('click', () => setTypeUI(btn.dataset.exType));
      });

      openPickerBtn.addEventListener('click', () => {
        openExercisePickerModal({
          initialQuery: nameInput.value.trim(),
          title: 'Escolher da biblioteca',
          onSelect: (chosen) => {
            openExerciseFormModal(workoutId, exerciseId, {
              ...chosen,
              sets: Number(setsInput.value) || (chosen.type === 'timed' ? 1 : 3),
              reps: chosen.type === 'timed'
                ? (chosen.durationUnit === 'min' ? '20-30 min' : '30-60 s')
                : (existing ? repsInput.value : '8-12'),
              rest: chosen.defaultRest,
              notes: notesInput.value.trim()
            });
          },
          onCreateCustom: (customQuery) => {
            openExerciseFormModal(workoutId, exerciseId, {
              name: customQuery,
              sets: Number(setsInput.value) || 3,
              reps: repsInput.value,
              rest: Number(restInput.value) || store.state.settings.defaultRest,
              notes: notesInput.value.trim()
            });
          }
        });
      });

      const renderSuggestions = (query) => {
        lastSuggestions = searchCatalog({
          query,
          userLibrary: store.state.exerciseLibrary
        }).slice(0, 10);

        if (!lastSuggestions.length) {
          acList.classList.remove('open');
          return;
        }

        acList.innerHTML = lastSuggestions.map((item, idx) => {
          const metaLine = formatExerciseMetaLine(item);
          return `
            <button type="button" class="autocomplete-option" data-ac-idx="${idx}">
              <span style="min-width:0;display:flex;flex-direction:column;">
                <span style="font-weight:700;">${esc(item.name)}</span>
                ${metaLine ? `<span class="text-xs text-muted">${esc(metaLine)}</span>` : ''}
              </span>
              <span class="badge">${item.type === 'timed' ? `Tempo (${esc(item.durationUnit)})` : 'Força'}</span>
            </button>
          `;
        }).join('');
        acList.classList.add('open');
      };

      nameInput.addEventListener('focus', () => renderSuggestions(nameInput.value));
      nameInput.addEventListener('input', () => {
        catalogIdInput.value = '';
        renderSuggestions(nameInput.value);
      });
      nameInput.addEventListener('blur', () => {
        setTimeout(() => acList.classList.remove('open'), 160);
      });

      acList.addEventListener('click', (ev) => {
        const opt = ev.target.closest('.autocomplete-option');
        if (!opt) return;
        const chosen = lastSuggestions[Number(opt.dataset.acIdx)];
        if (!chosen) return;
        applySelectedExercise(chosen);
        acList.classList.remove('open');
      });

      sheet.querySelector('#exercise-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        if (!name) return;

        const payload = {
          id: existing ? existing.id : uid('ex'),
          name,
          type: typeInput.value === 'timed' ? 'timed' : 'strength',
          sets: Math.max(1, Number(setsInput.value) || 1),
          reps: repsInput.value.trim() || '8-12',
          durationUnit: durSelect.value === 'min' ? 'min' : 's',
          rest: Math.max(0, Number(restInput.value) || 0),
          notes: notesInput.value.trim()
        };

        const resolvedByName = resolveExerciseMetadata({
          name,
          catalogId: catalogIdInput.value || undefined
        }, store.state.exerciseLibrary);

        const finalCatalogId = catalogIdInput.value || resolvedByName.catalogId || '';
        if (finalCatalogId) payload.catalogId = finalCatalogId;
        if (muscleSelect.value) payload.primaryMuscle = muscleSelect.value;
        if (equipmentSelect.value) payload.equipment = equipmentSelect.value;
        if (secondaryMuscles.length) payload.secondaryMuscles = secondaryMuscles;

        if (existing) {
          delete existing.catalogId;
          delete existing.primaryMuscle;
          delete existing.secondaryMuscles;
          delete existing.equipment;
          Object.assign(existing, payload);
        } else {
          workout.exercises.push(payload);
        }

        store.registerExerciseInLibrary(payload);
        store.getActivePlan().updatedAt = new Date().toISOString();
        showToast(existing ? 'Exercício atualizado!' : 'Exercício adicionado!');
        modal.close();
        store.persist({ render: true });
      });
    }
  });
}
