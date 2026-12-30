import { store } from '../../core/store.js';
import { esc, roundClean, toDateInputValue } from '../../utils/format.js';
import { uid } from '../../utils/id.js';
import { convertWeight } from '../../utils/workout-math.js';
import { getModal } from '../modal-dialog.js';
import { showToast } from '../toast-stack.js';

/**
 * Modal para registrar ou editar peso corporal e medidas biométricas opcionais.
 */
export function openBodyMetricModal(metricId = null) {
  const modal = getModal();
  const list = Array.isArray(store.state.bodyMetrics) ? store.state.bodyMetrics : [];
  const existing = metricId ? list.find((m) => m.id === metricId) : null;
  const unit = existing?.unit || store.state.settings.unit || 'kg';
  const latest = list[0] || null;

  const initialDate = existing?.date || toDateInputValue(new Date().toISOString());
  const initialWeight = existing
    ? existing.weight
    : (latest ? convertWeight(latest.weight, latest.unit || 'kg', unit) : '');
  const initialBodyFat = existing?.bodyFat ?? '';
  const initialWaist = existing?.waist ?? '';
  const initialChest = existing?.chest ?? '';
  const initialArm = existing?.arm ?? '';
  const initialThigh = existing?.thigh ?? '';
  const initialNotes = existing?.notes || '';

  modal.open(`
    <div class="modal-header">
      <h2 class="modal-title">${existing ? 'Editar medida corporal' : 'Registrar peso e medidas'}</h2>
      <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
    </div>
    <form id="body-metric-form">
      <div class="grid-2">
        <div class="field">
          <label for="bm-date">Data</label>
          <input id="bm-date" type="date" class="input" required value="${esc(initialDate)}" />
        </div>
        <div class="field">
          <label for="bm-weight">Peso corporal (${esc(unit)})</label>
          <input id="bm-weight" type="number" inputmode="decimal" step="0.1" min="20" max="400" class="input tabular" required placeholder="Ex.: 78,5" value="${esc(initialWeight)}" />
        </div>
      </div>

      <div class="section-label"><span>Medidas opcionais</span></div>
      <div class="grid-2">
        <div class="field">
          <label for="bm-bf">Gordura corporal (%)</label>
          <input id="bm-bf" type="number" inputmode="decimal" step="0.1" min="3" max="60" class="input tabular" placeholder="Ex.: 14,5" value="${esc(initialBodyFat)}" />
        </div>
        <div class="field">
          <label for="bm-waist">Cintura (cm)</label>
          <input id="bm-waist" type="number" inputmode="decimal" step="0.1" min="30" max="200" class="input tabular" placeholder="Ex.: 82" value="${esc(initialWaist)}" />
        </div>
        <div class="field">
          <label for="bm-chest">Peitoral (cm)</label>
          <input id="bm-chest" type="number" inputmode="decimal" step="0.1" min="40" max="200" class="input tabular" placeholder="Ex.: 104" value="${esc(initialChest)}" />
        </div>
        <div class="field">
          <label for="bm-arm">Braço (cm)</label>
          <input id="bm-arm" type="number" inputmode="decimal" step="0.1" min="15" max="80" class="input tabular" placeholder="Ex.: 38" value="${esc(initialArm)}" />
        </div>
        <div class="field">
          <label for="bm-thigh">Coxa (cm)</label>
          <input id="bm-thigh" type="number" inputmode="decimal" step="0.1" min="25" max="120" class="input tabular" placeholder="Ex.: 59" value="${esc(initialThigh)}" />
        </div>
      </div>

      <div class="field">
        <label for="bm-notes">Observações (opcional)</label>
        <input id="bm-notes" type="text" class="input" placeholder="Ex.: em jejum, pós-descanso..." value="${esc(initialNotes)}" />
      </div>

      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar registro</button>
      </div>
    </form>
  `, {
    onMount(sheet) {
      sheet.querySelector('#body-metric-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const parseOpt = (id) => {
          const raw = sheet.querySelector(id)?.value;
          if (raw === '' || raw === undefined || raw === null) return null;
          const n = Number(raw);
          return Number.isFinite(n) && n > 0 ? roundClean(n) : null;
        };

        const weight = parseOpt('#bm-weight');
        const date = sheet.querySelector('#bm-date')?.value || toDateInputValue(new Date().toISOString());
        if (!weight) {
          showToast('Informe um peso corporal válido.', true);
          return;
        }

        const entry = {
          id: existing ? existing.id : uid('bm'),
          date,
          weight,
          unit,
          bodyFat: parseOpt('#bm-bf'),
          waist: parseOpt('#bm-waist'),
          chest: parseOpt('#bm-chest'),
          arm: parseOpt('#bm-arm'),
          thigh: parseOpt('#bm-thigh'),
          notes: (sheet.querySelector('#bm-notes')?.value || '').trim()
        };

        if (!Array.isArray(store.state.bodyMetrics)) store.state.bodyMetrics = [];
        if (existing) {
          const idx = store.state.bodyMetrics.findIndex((m) => m.id === existing.id);
          if (idx >= 0) store.state.bodyMetrics[idx] = entry;
        } else {
          store.state.bodyMetrics.push(entry);
        }
        store.state.bodyMetrics.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        modal.close();
        showToast(existing ? 'Registro corporal atualizado!' : 'Peso corporal salvo!');
        store.persist({ render: true });
      });
    }
  });
}
