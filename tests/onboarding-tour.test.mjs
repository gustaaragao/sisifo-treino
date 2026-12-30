import assert from 'node:assert/strict';
import test from 'node:test';

import { TABS } from '../src/core/constants.js';
import { createDefaultState } from '../src/core/default-data.js';
import { normalizeState, store } from '../src/core/store.js';
import {
  finishOnboardingTour,
  getOnboardingState,
  nextOnboardingStep,
  ONBOARDING_STEPS,
  prevOnboardingStep,
  skipOnboardingTour,
  startOnboardingTour,
  subscribeOnboarding
} from '../src/services/onboarding-tour.js';

const EMOJI_RE = /[\p{Extended_Pictographic}]/u;

function setupMockStorage() {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
  return mem;
}

test('ONBOARDING_STEPS possui 7 passos válidos, abas conhecidas e zero emojis', () => {
  const validTabs = new Set(Object.values(TABS));
  assert.equal(ONBOARDING_STEPS.length, 7);

  const ids = new Set();
  for (const step of ONBOARDING_STEPS) {
    assert.ok(step.id && !ids.has(step.id), `ID inválido ou duplicado: ${step.id}`);
    ids.add(step.id);
    assert.ok(validTabs.has(step.tab), `Aba inválida no passo ${step.id}: ${step.tab}`);
    assert.ok(step.title && step.title.trim().length > 0);
    assert.ok(step.description && step.description.trim().length > 0);
    assert.equal(EMOJI_RE.test(step.title), false, `Emoji encontrado no título: ${step.title}`);
    assert.equal(EMOJI_RE.test(step.description), false, `Emoji encontrado na descrição: ${step.description}`);
    for (const tip of step.tips || []) {
      assert.equal(EMOJI_RE.test(tip), false, `Emoji encontrado na dica: ${tip}`);
    }
  }

  assert.deepEqual(
    ONBOARDING_STEPS.map((s) => s.tab),
    [TABS.HOME, TABS.HOME, TABS.WORKOUT, TABS.PLANS, TABS.HISTORY, TABS.SETTINGS, TABS.HOME]
  );
  assert.equal(ONBOARDING_STEPS[6].interactiveSetup, true);
});

test('fluxo completo do tour: início, avançar/voltar com limites, navegação real e conclusão', () => {
  setupMockStorage();
  store.state = createDefaultState();
  store.state.activeSession = { id: 'sess_active_keep', workoutName: 'Push', exercises: [] };
  store.ui.tab = TABS.HOME;
  store.ui.editingWorkoutId = 'w_push';

  const events = [];
  const unsubscribe = subscribeOnboarding((st) => events.push({ active: st.active, stepIndex: st.stepIndex, tab: st.step.tab }));

  // Estado inicial
  const initial = getOnboardingState();
  assert.equal(initial.active, false);
  assert.equal(initial.totalSteps, 7);
  assert.equal(initial.completed, false);

  // Não deve avançar/voltar se inativo
  assert.equal(nextOnboardingStep().active, false);
  assert.equal(prevOnboardingStep().active, false);

  // Inicia no passo 0 (com clamp para índice negativo)
  const started = startOnboardingTour({ startIndex: -5 });
  assert.equal(started.active, true);
  assert.equal(started.stepIndex, 0);
  assert.equal(store.ui.tab, TABS.HOME);
  assert.equal(store.ui.editingWorkoutId, null);
  assert.equal(store.state.activeSession.id, 'sess_active_keep');

  // Limite inferior: prev no índice 0 não sai de 0
  const clampedPrev = prevOnboardingStep();
  assert.equal(clampedPrev.stepIndex, 0);

  // Percorre todos os passos até o último
  const visitedTabs = [store.ui.tab];
  for (let i = 1; i < ONBOARDING_STEPS.length; i += 1) {
    const st = nextOnboardingStep();
    assert.equal(st.active, true);
    assert.equal(st.stepIndex, i);
    visitedTabs.push(store.ui.tab);
  }
  assert.deepEqual(visitedTabs, [
    TABS.HOME,
    TABS.HOME,
    TABS.WORKOUT,
    TABS.PLANS,
    TABS.HISTORY,
    TABS.SETTINGS,
    TABS.HOME
  ]);

  // Volta 1 passo e avança novamente
  assert.equal(prevOnboardingStep().stepIndex, 5);
  assert.equal(store.ui.tab, TABS.SETTINGS);
  assert.equal(nextOnboardingStep().stepIndex, 6);
  assert.equal(store.ui.tab, TABS.HOME);

  // activeSession nunca foi modificada
  assert.equal(store.state.activeSession.id, 'sess_active_keep');

  // Concluir fecha o tour e persiste onboardingCompleted = true
  const finished = finishOnboardingTour();
  assert.equal(finished.active, false);
  assert.equal(finished.completed, true);
  assert.equal(store.state.settings.onboardingCompleted, true);
  assert.ok(events.length >= 9);

  unsubscribe();
});

test('nextOnboardingStep no último passo conclui e skipOnboardingTour persiste estado', () => {
  setupMockStorage();
  store.state = createDefaultState();

  startOnboardingTour({ startIndex: 99 });
  assert.equal(getOnboardingState().stepIndex, 6);
  const doneByNext = nextOnboardingStep();
  assert.equal(doneByNext.active, false);
  assert.equal(store.state.settings.onboardingCompleted, true);

  // Reabrir manualmente e pular
  store.state.settings.onboardingCompleted = false;
  startOnboardingTour({ startIndex: 2 });
  assert.equal(getOnboardingState().active, true);
  assert.equal(store.ui.tab, TABS.WORKOUT);

  const skipped = skipOnboardingTour();
  assert.equal(skipped.active, false);
  assert.equal(skipped.completed, true);
  assert.equal(store.state.settings.onboardingCompleted, true);
});

test('normalizeState migra onboardingCompleted corretamente para usuários legados e novos', () => {
  // Usuário legado com sessões e sem campo onboardingCompleted -> true
  const legacyWithSessions = normalizeState({
    version: 2,
    plans: createDefaultState().plans,
    sessions: [{ id: 's1', workoutName: 'Push', startedAt: '2026-12-01T10:00:00.000Z', exercises: [] }],
    settings: { unit: 'kg' }
  });
  assert.equal(legacyWithSessions.settings.onboardingCompleted, true);

  // Usuário novo sem sessões e sem campo onboardingCompleted -> false
  const newUserNoSessions = normalizeState({
    version: 2,
    plans: createDefaultState().plans,
    sessions: [],
    settings: { unit: 'kg' }
  });
  assert.equal(newUserNoSessions.settings.onboardingCompleted, false);

  // Valor explícito false sempre respeitado mesmo com sessões
  const explicitFalse = normalizeState({
    version: 2,
    plans: createDefaultState().plans,
    sessions: [{ id: 's1', workoutName: 'Push', startedAt: '2026-12-01T10:00:00.000Z', exercises: [] }],
    settings: { unit: 'kg', onboardingCompleted: false }
  });
  assert.equal(explicitFalse.settings.onboardingCompleted, false);

  // Valor explícito true sempre respeitado mesmo sem sessões
  const explicitTrue = normalizeState({
    version: 2,
    plans: createDefaultState().plans,
    sessions: [],
    settings: { unit: 'kg', onboardingCompleted: true }
  });
  assert.equal(explicitTrue.settings.onboardingCompleted, true);
});
