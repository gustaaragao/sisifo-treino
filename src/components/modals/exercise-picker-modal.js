import { EQUIPMENT_TYPES, MUSCLE_FILTER_CHIPS } from '../../core/exercise-catalog.js';
import { store } from '../../core/store.js';
import { formatExerciseMetaLine, resolveMuscleFilterChipId, searchCatalog } from '../../utils/catalog-query.js';
import { esc } from '../../utils/format.js';
import { getModal } from '../modal-dialog.js';
import { openExerciseDetailModal } from './exercise-detail-modal.js';

/**
 * Abre o seletor/biblioteca filtrável de exercícios (estilo Hevy):
 * busca instantânea sem acento + chips de grupo muscular + filtro de equipamento
 * + prévia detalhada (animação SVG, mapa muscular, instruções e histórico).
 */
export function openExercisePickerModal({
  onSelect,
  onCreateCustom = null,
  initialQuery = '',
  initialMuscle = 'all',
  initialEquipment = 'all',
  title = 'Biblioteca de exercícios'
} = {}) {
  const modal = getModal();
  let query = initialQuery;
  let muscleFilter = resolveMuscleFilterChipId(initialMuscle);
  let equipmentFilter = initialEquipment;

  const equipmentOptions = [
    { id: 'all', label: 'Todos os equipamentos' },
    ...Object.values(EQUIPMENT_TYPES)
  ];

  const html = `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">${esc(title)}</h2>
        <div class="text-xs text-muted" id="picker-count-label"></div>
      </div>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>

    <div class="picker-controls">
      <div class="field" style="margin-bottom:10px;">
        <label for="picker-search" class="sr-only">Buscar exercício</label>
        <input id="picker-search" type="search" class="input" autocomplete="off" placeholder="Buscar por nome, músculo ou equipamento..." value="${esc(query)}" />
      </div>

      <div class="filter-chips-row" id="picker-muscle-chips" role="group" aria-label="Filtrar por grupo muscular">
        ${MUSCLE_FILTER_CHIPS.map((chip) => `
          <button type="button" class="filter-chip ${chip.id === muscleFilter ? 'active' : ''}" data-muscle-chip="${esc(chip.id)}">
            ${esc(chip.label)}
          </button>
        `).join('')}
      </div>

      <div class="field" style="margin-bottom:10px;">
        <label for="picker-equipment" class="sr-only">Filtrar por equipamento</label>
        <select id="picker-equipment" class="select">
          ${equipmentOptions.map((eq) => `
            <option value="${esc(eq.id)}" ${eq.id === equipmentFilter ? 'selected' : ''}>${esc(eq.label)}</option>
          `).join('')}
        </select>
      </div>
    </div>

    <div id="picker-results" class="picker-results" role="list"></div>

    ${onCreateCustom ? `
      <div class="mt-3">
        <button type="button" class="btn btn-secondary btn-block" id="picker-create-custom-btn">
          + Criar exercício personalizado
        </button>
      </div>
    ` : ''}
  `;

  modal.open(html, {
    onMount(sheet) {
      const searchInput = sheet.querySelector('#picker-search');
      const chipsRow = sheet.querySelector('#picker-muscle-chips');
      const equipSelect = sheet.querySelector('#picker-equipment');
      const resultsEl = sheet.querySelector('#picker-results');
      const countEl = sheet.querySelector('#picker-count-label');
      const createBtn = sheet.querySelector('#picker-create-custom-btn');

      let currentItems = [];

      const renderList = () => {
        currentItems = searchCatalog({
          query,
          muscleFilter,
          equipment: equipmentFilter,
          userLibrary: store.state.exerciseLibrary
        });

        if (countEl) {
          countEl.textContent = `${currentItems.length} exercício(s) encontrado(s)`;
        }

        if (!currentItems.length) {
          resultsEl.innerHTML = `
            <div class="empty-state" style="padding:24px 12px;">
              <h3>Nenhum exercício encontrado</h3>
              <p>Tente outro termo ou ajuste os filtros de músculo e equipamento.</p>
            </div>
          `;
          return;
        }

        resultsEl.innerHTML = currentItems.map((item, idx) => {
          const metaLine = formatExerciseMetaLine(item);
          return `
            <div class="picker-item" role="listitem">
              <button type="button" class="picker-item-main" data-picker-select="${idx}">
                <div class="picker-item-title">
                  <span>${esc(item.name)}</span>
                  ${item.isCustom ? '<span class="badge">Personalizado</span>' : ''}
                  ${item.type === 'timed' ? `<span class="badge">Tempo (${esc(item.durationUnit)})</span>` : ''}
                </div>
                <div class="picker-item-sub">${esc(metaLine || 'Exercício')} · Descanso ${item.defaultRest}s</div>
              </button>
              <button type="button" class="btn-icon picker-info-btn" data-picker-info="${idx}" aria-label="Ver instruções de ${esc(item.name)}" title="Como fazer">ⓘ</button>
            </div>
          `;
        }).join('');
      };

      searchInput.addEventListener('input', () => {
        query = searchInput.value;
        renderList();
      });

      chipsRow.addEventListener('click', (e) => {
        const chipBtn = e.target.closest('[data-muscle-chip]');
        if (!chipBtn) return;
        muscleFilter = chipBtn.dataset.muscleChip;
        chipsRow.querySelectorAll('[data-muscle-chip]').forEach((b) => {
          b.classList.toggle('active', b.dataset.muscleChip === muscleFilter);
        });
        renderList();
      });

      equipSelect.addEventListener('change', () => {
        equipmentFilter = equipSelect.value;
        renderList();
      });

      resultsEl.addEventListener('click', (e) => {
        const infoBtn = e.target.closest('[data-picker-info]');
        if (infoBtn) {
          const item = currentItems[Number(infoBtn.dataset.pickerInfo)];
          if (!item) return;
          openExerciseDetailModal(item, {
            initialTab: 'howto',
            onBack: () => openExercisePickerModal({
              onSelect,
              onCreateCustom,
              initialQuery: query,
              initialMuscle: muscleFilter,
              initialEquipment: equipmentFilter,
              title
            }),
            onSelect: onSelect ? (chosen) => onSelect(chosen) : null,
            selectLabel: 'Usar este exercício'
          });
          return;
        }

        const selBtn = e.target.closest('[data-picker-select]');
        if (selBtn) {
          const item = currentItems[Number(selBtn.dataset.pickerSelect)];
          if (!item) return;
          modal.close();
          if (typeof onSelect === 'function') onSelect(item);
        }
      });

      if (createBtn && onCreateCustom) {
        createBtn.addEventListener('click', () => {
          modal.close();
          onCreateCustom(query.trim());
        });
      }

      renderList();
    }
  });
}
