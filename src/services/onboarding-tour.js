import { TABS } from '../core/constants.js';
import { store } from '../core/store.js';

/**
 * Definição declarativa dos 7 passos do Getting Started interativo.
 * Cada passo navega para uma aba real do app e destaca um elemento real da UI.
 */
export const ONBOARDING_STEPS = Object.freeze([
  Object.freeze({
    id: 'welcome',
    tab: TABS.HOME,
    selector: '.brand-header',
    fallbackSelector: null,
    title: 'Boas-vindas ao Sísifo Treino',
    description:
      'Seu diário de academia 100% offline. Sem conta, sem servidor e sem anúncios: tudo fica salvo com segurança direto no seu aparelho.',
    tips: Object.freeze([
      'Funciona mesmo sem internet na academia',
      'Persistência dupla (IndexedDB + espelho síncrono) para evitar perda de dados',
      'Cada série marcada é salva na hora, não apenas ao finalizar'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'today',
    tab: TABS.HOME,
    selector: '.card-highlight',
    fallbackSelector: '[aria-label="Dia de descanso"]',
    title: 'Treino do dia e constância',
    description:
      'A tela Hoje mostra automaticamente o treino programado para o dia da semana, seu progresso semanal e a sequência (streak) de semanas batendo a meta.',
    tips: Object.freeze([
      'Inicie o treino do dia com um toque ou escolha qualquer outro abaixo',
      'Acompanhe a barra semanal e o volume acumulado',
      'Use "Iniciar treino livre" quando quiser montar um treino na hora'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'workout',
    tab: TABS.WORKOUT,
    selector: '#app-container .card',
    fallbackSelector: null,
    title: 'Modo Treino ao vivo',
    description:
      'Ao iniciar uma sessão, você ganha ferramentas pensadas para usar com uma mão entre uma série e outra, sem perder o foco ao digitar cargas.',
    tips: Object.freeze([
      'Marque tipos de série: W (aquecimento), D (drop set) e F (falha)',
      'Registre esforço na escala RIR ou RPE e gere séries de aquecimento em 1 toque',
      'Use a calculadora de anilhas, notas fixas por exercício e cronômetro de descanso persistente'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'plans',
    tab: TABS.PLANS,
    selector: '[data-plans-action="open-catalog"]',
    fallbackSelector: '#app-container .card',
    title: 'Fichas e Catálogo Visual',
    description:
      'Organize múltiplas fichas de treino, escolha os dias da semana e reordene exercícios com facilidade. Abra o Catálogo para explorar novos movimentos.',
    tips: Object.freeze([
      'Crie e alterne entre diferentes fichas quando mudar seu planejamento',
      'Arraste exercícios para reordenar conforme a logística da academia',
      'Catálogo embutido com 80+ exercícios, animações SVG passo a passo e mapa muscular'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'history',
    tab: TABS.HISTORY,
    selector: '.history-subtabs',
    fallbackSelector: '#app-container .card',
    title: 'Evolução, Heatmap e Recordes',
    description:
      'Acompanhe tudo o que você já levantou em cinco sub-abas dedicadas para enxergar sua evolução de forma objetiva.',
    tips: Object.freeze([
      'Sessões e Calendário: revise ou edite qualquer treino anterior',
      'Músculos: mapa de calor (heatmap) semanal por grupo muscular',
      'Progresso (1RM/carga/volume), Recordes (PRs) e Corpo (peso + força relativa)'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'settings',
    tab: TABS.SETTINGS,
    selector: '[data-set-action="share-backup"]',
    fallbackSelector: '#app-container .card',
    title: 'Backup, Cofre Local e Ajustes',
    description:
      'Como seus dados vivem só no seu aparelho, exporte backups quando quiser ou recupere versões anteriores direto pelo Cofre Local.',
    tips: Object.freeze([
      'Exporte ou compartilhe backup em JSON e importe históricos CSV (Strong/Hevy)',
      'Cofre Local salva auto-snapshots antes de importações e ao concluir treinos',
      'Personalize descanso padrão, fórmula de 1RM, som e vibração nesta aba'
    ]),
    interactiveSetup: false
  }),
  Object.freeze({
    id: 'setup',
    tab: TABS.HOME,
    selector: null,
    fallbackSelector: null,
    title: 'Configure e comece',
    description:
      'Antes de treinar, escolha sua unidade de carga e o incremento padrão dos botões de ajuste rápido. Você pode mudar tudo depois em Ajustes.',
    tips: Object.freeze([
      'Você pode rever este tour quando quiser em Ajustes > Tour guiado'
    ]),
    interactiveSetup: true
  })
]);

const tourState = {
  active: false,
  stepIndex: 0
};

const listeners = new Set();

function clampStepIndex(index) {
  const numeric = Number.isFinite(Number(index)) ? Math.trunc(Number(index)) : 0;
  return Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, numeric));
}

function notify() {
  const snapshot = getOnboardingState();
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function navigateToStep(step) {
  if (!step) return;
  store.setUI({ tab: step.tab, editingWorkoutId: null });
}

function completeOnboarding() {
  tourState.active = false;
  tourState.stepIndex = 0;
  if (!store.state.settings || typeof store.state.settings !== 'object') {
    store.state.settings = {};
  }
  store.state.settings.onboardingCompleted = true;
  store.persist({ render: true });
  notify();
}

export function getOnboardingState() {
  const stepIndex = clampStepIndex(tourState.stepIndex);
  return {
    active: tourState.active,
    stepIndex,
    totalSteps: ONBOARDING_STEPS.length,
    step: ONBOARDING_STEPS[stepIndex],
    completed: Boolean(store.state.settings?.onboardingCompleted)
  };
}

export function subscribeOnboarding(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startOnboardingTour({ startIndex = 0 } = {}) {
  tourState.stepIndex = clampStepIndex(startIndex);
  tourState.active = true;
  navigateToStep(ONBOARDING_STEPS[tourState.stepIndex]);
  notify();
  return getOnboardingState();
}

export function nextOnboardingStep() {
  if (!tourState.active) return getOnboardingState();
  if (tourState.stepIndex >= ONBOARDING_STEPS.length - 1) {
    completeOnboarding();
    return getOnboardingState();
  }
  tourState.stepIndex = clampStepIndex(tourState.stepIndex + 1);
  navigateToStep(ONBOARDING_STEPS[tourState.stepIndex]);
  notify();
  return getOnboardingState();
}

export function prevOnboardingStep() {
  if (!tourState.active) return getOnboardingState();
  const prevIdx = clampStepIndex(tourState.stepIndex - 1);
  if (prevIdx === tourState.stepIndex) return getOnboardingState();
  tourState.stepIndex = prevIdx;
  navigateToStep(ONBOARDING_STEPS[tourState.stepIndex]);
  notify();
  return getOnboardingState();
}

export function skipOnboardingTour() {
  completeOnboarding();
  return getOnboardingState();
}

export function finishOnboardingTour() {
  completeOnboarding();
  return getOnboardingState();
}
