import { esc, formatNumber } from '../../utils/format.js';
import { calculatePlatesPerSide } from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';

function getBarPresets(unit) {
  if (unit === 'lb') {
    return [
      { label: 'Olímpica (45 lb)', weight: 45 },
      { label: 'Padrão (25 lb)', weight: 25 },
      { label: 'Barra W (15 lb)', weight: 15 },
      { label: 'Sem barra (0)', weight: 0 }
    ];
  }
  return [
    { label: 'Olímpica (20 kg)', weight: 20 },
    { label: 'Padrão (12 kg)', weight: 12 },
    { label: 'Barra W (8 kg)', weight: 8 },
    { label: 'Sem barra (0)', weight: 0 }
  ];
}

function defaultBarForEquipment(equipment, unit) {
  if (equipment === 'machine' || equipment === 'cable' || equipment === 'dumbbell') {
    return 0;
  }
  return unit === 'lb' ? 45 : 20;
}

function plateHeightPercent(weight, unit) {
  const maxPlate = unit === 'lb' ? 45 : 25;
  const ratio = Math.min(1, Math.max(0.32, Math.sqrt(weight / maxPlate)));
  return Math.round(ratio * 100);
}

/**
 * Calculadora visual de anilhas por lado (estilo Strong/Hevy).
 */
export function openPlateCalculatorModal({
  initialWeight = 60,
  unit = 'kg',
  equipment = 'barbell',
  exerciseName = '',
  onApply = null
} = {}) {
  const modal = getModal();
  const presets = getBarPresets(unit);
  let targetWeight = Math.max(0, Number(initialWeight) || (unit === 'lb' ? 135 : 60));
  let barWeight = defaultBarForEquipment(equipment, unit);
  const step = unit === 'lb' ? 5 : 2.5;

  const html = `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Calculadora de anilhas</h2>
        ${exerciseName ? `<div class="text-xs text-muted">${esc(exerciseName)}</div>` : ''}
      </div>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>

    <div class="field">
      <label for="plate-target-weight">Carga total desejada (${esc(unit)})</label>
      <div class="stepper">
        <button type="button" class="stepper-btn" id="plate-dec" aria-label="Diminuir carga">−</button>
        <input id="plate-target-weight" type="number" inputmode="decimal" step="any" min="0" max="2000" class="stepper-input" value="${esc(targetWeight)}" />
        <button type="button" class="stepper-btn" id="plate-inc" aria-label="Aumentar carga">+</button>
      </div>
    </div>

    <div class="field">
      <label>Peso da barra</label>
      <div class="rest-presets-grid" id="plate-bar-presets">
        ${presets.map((p) => `
          <button type="button" class="filter-chip ${p.weight === barWeight ? 'active' : ''}" data-bar-weight="${p.weight}">
            ${esc(p.label)}
          </button>
        `).join('')}
      </div>
    </div>

    <div id="plate-visual-output" class="plate-calc-card mb-3"></div>

    ${onApply ? `
      <div class="btn-row">
        <button type="button" class="btn btn-secondary btn-sm" id="plate-apply-one">Aplicar 1ª pendente</button>
        <button type="button" class="btn btn-primary btn-sm" id="plate-apply-all">Aplicar em todas pendentes</button>
      </div>
    ` : `
      <button type="button" class="btn btn-primary btn-block" data-modal-action="close">Fechar</button>
    `}
  `;

  modal.open(html, {
    onMount(sheet) {
      const inp = sheet.querySelector('#plate-target-weight');
      const output = sheet.querySelector('#plate-visual-output');
      const presetsWrap = sheet.querySelector('#plate-bar-presets');

      const renderCalc = () => {
        const res = calculatePlatesPerSide(targetWeight, { barWeight, unit });

        const platesVisualHtml = res.flatPlates.length > 0
          ? res.flatPlates.slice(0, 10).map((w) => {
            const h = plateHeightPercent(w, unit);
            return `
              <div class="barbell-plate" style="height:${h}%;" title="${formatNumber(w)} ${esc(unit)}">
                <span>${formatNumber(w)}</span>
              </div>
            `;
          }).join('')
          : '<span class="text-xs text-muted">Somente a barra</span>';

        const breakdownText = res.platesPerSide.length > 0
          ? res.platesPerSide.map((p) => `${p.count}× ${formatNumber(p.weight)} ${unit}`).join(' + ')
          : (res.barWeight > 0 ? 'Nenhuma anilha (somente a barra)' : 'Informe uma carga acima de 0');

        const noteHtml = !res.exact && targetWeight > 0
          ? `<div class="text-xs mt-2" style="color:#fde68a;">Diferença de ${formatNumber(Math.abs(res.remainderTotal))} ${esc(unit)} com as anilhas padrão (total montável: ${formatNumber(res.achievedTotal)} ${esc(unit)}).</div>`
          : '';

        output.innerHTML = `
          <div class="plate-calc-summary">
            <div>
              <span class="text-xs text-muted">Por lado</span>
              <div style="font-weight:800;font-size:1.05rem;" class="tabular">${formatNumber(res.perSideAchieved)} ${esc(unit)}</div>
            </div>
            <div style="text-align:right;">
              <span class="text-xs text-muted">Total montado</span>
              <div style="font-weight:800;font-size:1.05rem;" class="tabular">${formatNumber(res.achievedTotal)} ${esc(unit)}</div>
            </div>
          </div>

          <div class="barbell-diagram" aria-label="Diagrama de anilhas por lado">
            <div class="barbell-shaft"></div>
            <div class="barbell-collar"></div>
            <div class="barbell-sleeve">
              ${platesVisualHtml}
            </div>
          </div>

          <div class="plate-breakdown-text tabular">
            <strong>Coloque de cada lado:</strong> ${esc(breakdownText)}
          </div>
          ${noteHtml}
        `;
      };

      inp.addEventListener('input', () => {
        targetWeight = Math.min(2000, Math.max(0, Number(inp.value) || 0));
        renderCalc();
      });

      sheet.querySelector('#plate-dec')?.addEventListener('click', () => {
        targetWeight = Math.max(0, Math.round((targetWeight - step) * 100) / 100);
        inp.value = targetWeight;
        renderCalc();
      });

      sheet.querySelector('#plate-inc')?.addEventListener('click', () => {
        targetWeight = Math.round((targetWeight + step) * 100) / 100;
        inp.value = targetWeight;
        renderCalc();
      });

      presetsWrap?.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-bar-weight]');
        if (!chip) return;
        barWeight = Number(chip.dataset.barWeight) || 0;
        presetsWrap.querySelectorAll('[data-bar-weight]').forEach((b) => {
          b.classList.toggle('active', b === chip);
        });
        renderCalc();
      });

      if (onApply) {
        const applyHandler = (applyAll) => {
          const res = calculatePlatesPerSide(targetWeight, { barWeight, unit });
          const finalWeight = targetWeight > 0 ? res.achievedTotal : 0;
          modal.close();
          onApply(finalWeight, { applyAll });
        };
        sheet.querySelector('#plate-apply-one')?.addEventListener('click', () => applyHandler(false));
        sheet.querySelector('#plate-apply-all')?.addEventListener('click', () => applyHandler(true));
      }

      renderCalc();
    }
  });
}
