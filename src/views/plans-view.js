import { DAY_NAMES_FULL, DAY_NAMES_SHORT, WEEK_ORDER } from '../core/constants.js';
import { store } from '../core/store.js';
import { getModal } from '../components/modal-dialog.js';
import { openExerciseDetailModal } from '../components/modals/exercise-detail-modal.js';
import { openExerciseFormModal } from '../components/modals/exercise-form-modal.js';
import { openExercisePickerModal } from '../components/modals/exercise-picker-modal.js';
import { openPlanFormModal } from '../components/modals/plan-form-modal.js';
import { openWorkoutFormModal } from '../components/modals/workout-form-modal.js';
import { showToast } from '../components/toast-stack.js';
import { formatExerciseMetaLine, resolveExerciseMetadata } from '../utils/catalog-query.js';
import { esc } from '../utils/format.js';
import { uid } from '../utils/id.js';

function bindExerciseDragAndDrop(list, workout) {
  if (!list || !workout) return;
  let dragIndex = null;
  let currentOverIndex = null;

  list.querySelectorAll('[data-drag-handle]').forEach((handle) => {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragIndex = Number(handle.dataset.dragHandle);
      currentOverIndex = dragIndex;
      handle.closest('.exercise-edit-item')?.classList.add('dragging');
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (dragIndex === null) return;
      const items = list.querySelectorAll('.exercise-edit-item');
      for (const el of items) {
        const rect = el.getBoundingClientRect();
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          currentOverIndex = Number(el.dataset.dragIdx);
          break;
        }
      }
    });

    const finishDrag = () => {
      if (dragIndex === null) return;
      const from = dragIndex;
      const to = currentOverIndex;
      dragIndex = null;
      currentOverIndex = null;

      if (to !== null && to !== from) {
        const [moved] = workout.exercises.splice(from, 1);
        workout.exercises.splice(to, 0, moved);
        store.getActivePlan().updatedAt = new Date().toISOString();
        showToast('Ordem salva!');
        store.persist({ render: true });
      } else {
        store.notify('ui');
      }
    };

    handle.addEventListener('pointerup', finishDrag);
    handle.addEventListener('pointercancel', finishDrag);
  });
}

function mountWorkoutExercisesSubView(container, workout) {
  const daysText = (workout.days || []).length
    ? workout.days.map((d) => DAY_NAMES_FULL[d]).join(', ')
    : 'Nenhum dia associado';

  const exListHtml = (workout.exercises || []).length > 0
    ? workout.exercises.map((ex, idx) => {
        const metaLine = formatExerciseMetaLine(resolveExerciseMetadata(ex, store.state.exerciseLibrary));
        return `
        <div class="exercise-edit-item" data-drag-idx="${idx}">
          <div class="drag-handle" data-drag-handle="${idx}" aria-label="Arrastar para reordenar" title="Segure e arraste">⠿</div>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:0.96rem;">${esc(ex.name)}</div>
            ${metaLine ? `<div class="text-xs" style="color:var(--primary);margin-bottom:2px;">${esc(metaLine)}</div>` : ''}
            <div class="text-xs text-muted">
              ${ex.sets}× ${esc(ex.reps)} · ${ex.type === 'timed' ? `Tempo (${esc(ex.durationUnit)})` : 'Carga e reps'} · Descanso ${ex.rest}s
            </div>
            ${ex.notes ? `<div class="text-xs" style="color:var(--accent);margin-top:2px;">${esc(ex.notes)}</div>` : ''}
          </div>
          <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="btn-icon" data-plans-action="info-ex" data-exid="${esc(ex.id)}" aria-label="Como fazer ${esc(ex.name)}" title="Guia e mapa muscular">ⓘ</button>
            <button type="button" class="btn-icon" data-plans-action="move-ex" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Subir exercício">↑</button>
            <button type="button" class="btn-icon" data-plans-action="move-ex" data-idx="${idx}" data-dir="1" ${idx === workout.exercises.length - 1 ? 'disabled' : ''} aria-label="Descer exercício">↓</button>
            <button type="button" class="btn-icon" data-plans-action="edit-ex" data-exid="${esc(ex.id)}" aria-label="Editar exercício">✎</button>
            <button type="button" class="btn-icon" style="color:#fca5a5;" data-plans-action="delete-ex" data-exid="${esc(ex.id)}" aria-label="Excluir exercício">✕</button>
          </div>
        </div>
      `;
      }).join('')
    : `
      <div class="empty-state">
        <span class="empty-state-icon">📋</span>
        <h3>Treino sem exercícios</h3>
        <p>Adicione exercícios da biblioteca ou crie um personalizado abaixo.</p>
      </div>
    `;

  container.innerHTML = `
    <header class="page-header">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <button type="button" class="btn-icon" data-plans-action="back" aria-label="Voltar para fichas">←</button>
        <div style="min-width:0;">
          <h1 class="page-title" style="font-size:1.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(workout.name)}</h1>
          <p class="page-subtitle">${esc(daysText)}</p>
        </div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-plans-action="edit-workout">Editar info</button>
    </header>

    <section class="card">
      <div class="section-label">
        <span>Exercícios (${workout.exercises.length})</span>
        <span class="text-xs text-muted">Arraste ⠿ ou use ↑ ↓</span>
      </div>
      <div id="exercise-sortable-list">${exListHtml}</div>
      <div class="btn-row mt-3">
        <button type="button" class="btn btn-primary" data-plans-action="pick-ex">
          📚 Da biblioteca
        </button>
        <button type="button" class="btn btn-secondary" data-plans-action="add-ex">
          + Personalizado
        </button>
      </div>
    </section>
  `;

  bindExerciseDragAndDrop(container.querySelector('#exercise-sortable-list'), workout);

  const onClick = (e) => {
    const btn = e.target.closest('[data-plans-action]');
    if (!btn) return;
    const act = btn.dataset.plansAction;

    if (act === 'back') {
      store.setUI({ editingWorkoutId: null });
    } else if (act === 'edit-workout') {
      openWorkoutFormModal(workout.id);
    } else if (act === 'pick-ex') {
      openExercisePickerModal({
        title: `Adicionar em ${workout.name}`,
        onSelect: (chosen) => {
          openExerciseFormModal(workout.id, null, {
            ...chosen,
            sets: chosen.type === 'timed' ? 1 : 3,
            reps: chosen.type === 'timed' ? (chosen.durationUnit === 'min' ? '20-30 min' : '30-60 s') : '8-12',
            rest: chosen.defaultRest
          });
        },
        onCreateCustom: (customName) => {
          openExerciseFormModal(workout.id, null, customName ? { name: customName } : null);
        }
      });
    } else if (act === 'add-ex') {
      openExerciseFormModal(workout.id);
    } else if (act === 'info-ex') {
      const ex = workout.exercises.find((item) => item.id === btn.dataset.exid);
      if (ex) openExerciseDetailModal(ex);
    } else if (act === 'edit-ex') {
      openExerciseFormModal(workout.id, btn.dataset.exid);
    } else if (act === 'move-ex') {
      const idx = Number(btn.dataset.idx);
      const target = idx + Number(btn.dataset.dir);
      if (target < 0 || target >= workout.exercises.length) return;
      const [item] = workout.exercises.splice(idx, 1);
      workout.exercises.splice(target, 0, item);
      store.getActivePlan().updatedAt = new Date().toISOString();
      showToast('Ordem atualizada.');
      store.persist({ render: true });
    } else if (act === 'delete-ex') {
      const ex = workout.exercises.find((item) => item.id === btn.dataset.exid);
      if (!ex) return;
      getModal().confirm({
        title: 'Remover exercício?',
        message: `Deseja remover "${ex.name}" do treino "${workout.name}"?`,
        confirmText: 'Remover',
        danger: true,
        onConfirm: () => {
          workout.exercises = workout.exercises.filter((item) => item.id !== ex.id);
          store.getActivePlan().updatedAt = new Date().toISOString();
          showToast('Exercício removido.');
          store.persist({ render: true });
        }
      });
    }
  };

  container.addEventListener('click', onClick);
  return () => container.removeEventListener('click', onClick);
}

export function mountPlansView(container) {
  const activePlan = store.getActivePlan();
  const workouts = store.getWorkouts();

  if (store.ui.editingWorkoutId) {
    const workout = workouts.find((w) => w.id === store.ui.editingWorkoutId);
    if (workout) return mountWorkoutExercisesSubView(container, workout);
    store.ui.editingWorkoutId = null;
  }

  container.innerHTML = `
    <header class="page-header">
      <div>
        <h1 class="page-title">Fichas e Treinos</h1>
        <p class="page-subtitle">Salve fichas completas e organize sua semana</p>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button type="button" class="btn btn-secondary btn-sm" data-plans-action="open-catalog">📚 Catálogo</button>
        <button type="button" class="btn btn-primary btn-sm" data-plans-action="new-workout">+ Treino</button>
      </div>
    </header>

    <section class="card" aria-label="Fichas salvas">
      <div class="section-label">
        <span>Ficha ativa (configuração salva)</span>
        <span class="badge">${store.state.plans.length} ficha(s)</span>
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label for="plan-select" class="sr-only">Selecionar ficha salva</label>
        <select id="plan-select" class="select">
          ${store.state.plans.map((p) => `
            <option value="${esc(p.id)}" ${p.id === activePlan.id ? 'selected' : ''}>
              ${esc(p.name)} (${(p.workouts || []).length} treinos)
            </option>
          `).join('')}
        </select>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary btn-sm" data-plans-action="save-plan">💾 Salvar como ficha</button>
        <button type="button" class="btn btn-secondary btn-sm" data-plans-action="rename-plan">✎ Renomear</button>
        ${store.state.plans.length > 1 ? '<button type="button" class="btn btn-danger btn-sm" data-plans-action="delete-plan">🗑 Excluir ficha</button>' : ''}
      </div>
    </section>

    <section class="card" aria-label="Treinos da ficha">
      <div class="section-label">
        <span>Treinos em "${esc(activePlan.name)}"</span>
        <span>${workouts.length} treino(s)</span>
      </div>
      ${workouts.length === 0 ? `
        <div class="empty-state">
          <span class="empty-state-icon">🗓</span>
          <h3>Nenhum treino nesta ficha</h3>
          <p>Crie treinos e associe aos dias da semana.</p>
          <button type="button" class="btn btn-primary" data-plans-action="new-workout">+ Criar primeiro treino</button>
        </div>
      ` : workouts.map((w) => {
        const daysHtml = (w.days || []).length
          ? w.days.map((d) => `<span class="badge badge-primary" style="padding:2px 8px;">${DAY_NAMES_SHORT[d]}</span>`).join(' ')
          : '<span class="badge">Sem dia</span>';
        return `
          <div class="card" style="background:var(--bg-surface);margin-bottom:10px;padding:12px;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <div style="min-width:0;">
                <div style="font-weight:800;font-size:1rem;margin-bottom:4px;">${esc(w.name)}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;">${daysHtml}</div>
              </div>
              <span class="badge">${(w.exercises || []).length} ex.</span>
            </div>
            ${w.notes ? `<div class="text-xs text-muted mb-2">${esc(w.notes)}</div>` : ''}
            <div class="btn-row">
              <button type="button" class="btn btn-primary btn-sm" data-plans-action="open-exercises" data-id="${esc(w.id)}">Exercícios</button>
              <button type="button" class="btn btn-secondary btn-sm" data-plans-action="edit-workout" data-id="${esc(w.id)}">Editar</button>
              <button type="button" class="btn btn-secondary btn-sm" data-plans-action="duplicate-workout" data-id="${esc(w.id)}">Duplicar</button>
              <button type="button" class="btn btn-danger btn-sm" data-plans-action="delete-workout" data-id="${esc(w.id)}" aria-label="Excluir treino ${esc(w.name)}">✕</button>
            </div>
          </div>
        `;
      }).join('')}
      ${(() => {
        const plannedDays = new Set(workouts.flatMap((w) => w.days || []));
        const restEntries = WEEK_ORDER
          .filter((d) => !plannedDays.has(d) && activePlan.restDays?.[d])
          .map((d) => ({ day: d, note: activePlan.restDays[d] }));
        if (!restEntries.length) return '';
        return `
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
            <div class="text-xs text-muted" style="font-weight:700;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;">Dias de descanso &amp; cardio</div>
            ${restEntries.map((item) => `
              <div class="text-xs text-muted" style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;">
                <span class="badge badge-accent" style="padding:2px 8px;flex-shrink:0;">${DAY_NAMES_SHORT[item.day]}</span>
                <span>${esc(item.note)}</span>
              </div>
            `).join('')}
          </div>
        `;
      })()}
    </section>
  `;

  const onChange = (e) => {
    if (e.target.id === 'plan-select') {
      store.state.activePlanId = e.target.value;
      showToast('Ficha ativa alterada!');
      store.persist({ render: true });
    }
  };

  const onClick = (e) => {
    const btn = e.target.closest('[data-plans-action]');
    if (!btn) return;
    const act = btn.dataset.plansAction;

    if (act === 'new-workout') {
      openWorkoutFormModal();
    } else if (act === 'open-catalog') {
      openExercisePickerModal({
        title: 'Catálogo de exercícios',
        onSelect: (chosen) => {
          openExerciseDetailModal(chosen, {
            initialTab: 'howto',
            onBack: () => openExercisePickerModal({
              title: 'Catálogo de exercícios',
              onSelect: (item) => openExerciseDetailModal(item)
            })
          });
        }
      });
    } else if (act === 'edit-workout') {
      openWorkoutFormModal(btn.dataset.id);
    } else if (act === 'open-exercises') {
      store.setUI({ editingWorkoutId: btn.dataset.id });
    } else if (act === 'save-plan') {
      openPlanFormModal(false);
    } else if (act === 'rename-plan') {
      openPlanFormModal(true);
    } else if (act === 'delete-plan') {
      if (store.state.plans.length <= 1) return;
      getModal().confirm({
        title: 'Excluir ficha salva?',
        message: `Deseja excluir a ficha "${activePlan.name}"? O histórico de sessões concluídas será mantido.`,
        confirmText: 'Excluir ficha',
        danger: true,
        onConfirm: () => {
          store.state.plans = store.state.plans.filter((p) => p.id !== activePlan.id);
          store.state.activePlanId = store.state.plans[0].id;
          showToast('Ficha excluída.');
          store.persist({ render: true });
        }
      });
    } else if (act === 'duplicate-workout') {
      const orig = activePlan.workouts.find((w) => w.id === btn.dataset.id);
      if (!orig) return;
      const copy = JSON.parse(JSON.stringify(orig));
      copy.id = uid('w');
      copy.name = `${orig.name} (cópia)`;
      copy.days = [];
      copy.exercises = (copy.exercises || []).map((ex) => ({ ...ex, id: uid('ex') }));
      activePlan.workouts.push(copy);
      activePlan.updatedAt = new Date().toISOString();
      showToast('Treino duplicado!');
      store.persist({ render: true });
    } else if (act === 'delete-workout') {
      const w = activePlan.workouts.find((item) => item.id === btn.dataset.id);
      if (!w) return;
      getModal().confirm({
        title: 'Excluir treino?',
        message: `Tem certeza que deseja excluir "${w.name}" da ficha atual? Seu histórico passado não será apagado.`,
        confirmText: 'Excluir treino',
        danger: true,
        onConfirm: () => {
          activePlan.workouts = activePlan.workouts.filter((item) => item.id !== w.id);
          activePlan.updatedAt = new Date().toISOString();
          showToast('Treino excluído.');
          store.persist({ render: true });
        }
      });
    }
  };

  container.addEventListener('change', onChange);
  container.addEventListener('click', onClick);
  return () => {
    container.removeEventListener('change', onChange);
    container.removeEventListener('click', onClick);
  };
}
