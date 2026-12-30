import { useSyncExternalStore } from 'react';

import { TABS } from '@/core/constants';
import { store } from '@/core/store';
import type { OnboardingStep } from '@/types/models';

export const ONBOARDING_STEPS: readonly OnboardingStep[] = Object.freeze([
  {
    id: 'welcome',
    tab: TABS.HOME,
    title: 'Bem-vindo ao Sísifo Treino',
    description: 'Seu diário pessoal de academia 100% offline para Android e iOS, sem conta e sem depender de servidor externo.',
    tips: [
      'Todos os treinos ficam salvos localmente no seu celular.',
      'Cada série marcada ou editada é gravada na hora.',
      'Você pode refazer este tour quando quiser em Ajustes.'
    ]
  },
  {
    id: 'today',
    tab: TABS.HOME,
    title: 'Treino do dia e constância',
    description: 'Na tela Hoje você vê o treino agendado para o dia da semana, acompanha sua sequência semanal e começa em um toque.',
    tips: [
      'Toque em Iniciar treino de hoje para abrir a ficha do dia.',
      'Se preferir, escolha qualquer outro treino ou um treino livre.',
      'Acompanhe seus dias concluídos na faixa semanal.'
    ]
  },
  {
    id: 'workout',
    tab: TABS.WORKOUT,
    title: 'Modo treino ao vivo',
    description: 'Registre carga, repetições ou tempo com botões grandes para uso com uma mão, sem perder o foco do teclado.',
    tips: [
      'Marque séries como Aquecimento (W), Drop set (D) ou Falha (F).',
      'Use RIR/RPE, notas fixadas e sugestão de sobrecarga progressiva.',
      'Gere aquecimento automático, calcule anilhas e use o timer persistente.'
    ]
  },
  {
    id: 'plans',
    tab: TABS.PLANS,
    title: 'Fichas e catálogo visual',
    description: 'Organize múltiplas fichas de treino, associe dias da semana, reordene exercícios e consulte o catálogo completo.',
    tips: [
      'Use o botão Catálogo para explorar 84 exercícios em português.',
      'Cada exercício traz instruções passo a passo, animação e mapa muscular.',
      'Reordene exercícios rapidamente com os botões subir e descer.'
    ]
  },
  {
    id: 'history',
    tab: TABS.HISTORY,
    title: 'Evolução, mapa de calor e recordes',
    description: 'Acompanhe sua progressão em 5 visões integradas: Sessões, Músculos, Progresso, Recordes e Corpo.',
    tips: [
      'Filtre sessões no calendário mensal ou por busca de exercício.',
      'Veja o volume semanal por grupo muscular no mapa de calor.',
      'Acompanhe 1RM estimado, PRs, peso corporal e força relativa.'
    ]
  },
  {
    id: 'settings',
    tab: TABS.SETTINGS,
    title: 'Backup, cofre local e atualizações',
    description: 'Seus dados são só seus. Exporte ou compartilhe backups em JSON e CSV quando quiser, ou restaure pontos automáticos.',
    tips: [
      'Compartilhe backups JSON no Drive, WhatsApp ou Arquivos.',
      'Importe históricos em CSV do Strong ou Hevy.',
      'O Cofre Local guarda automaticamente até 8 pontos de restauração.'
    ]
  },
  {
    id: 'setup',
    tab: TABS.HOME,
    title: 'Configure e comece',
    description: 'Defina sua unidade de peso e o passo padrão dos botões de ajuste. Você poderá alterar isso depois em Ajustes.',
    tips: [
      'Os ajustes escolhidos aqui são aplicados imediatamente.'
    ],
    interactiveSetup: true
  }
]);

export interface OnboardingState {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  step: OnboardingStep;
  completed: boolean;
}

const listeners = new Set<() => void>();
let active = false;
let stepIndex = 0;

function clampStepIndex(index: number): number {
  const n = Math.floor(Number(index));
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n >= ONBOARDING_STEPS.length) return ONBOARDING_STEPS.length - 1;
  return n;
}

let cachedSnapshot: OnboardingState = buildSnapshot();

function buildSnapshot(): OnboardingState {
  const idx = clampStepIndex(stepIndex);
  return {
    active,
    stepIndex: idx,
    totalSteps: ONBOARDING_STEPS.length,
    step: ONBOARDING_STEPS[idx],
    completed: Boolean(store.state.settings?.onboardingCompleted)
  };
}

function notify(): void {
  cachedSnapshot = buildSnapshot();
  for (const listener of listeners) {
    listener();
  }
}

function completeOnboarding(): void {
  active = false;
  stepIndex = 0;
  store.state.settings.onboardingCompleted = true;
  store.persist({ render: true, reason: 'onboarding' });
  notify();
}

export function getOnboardingState(): OnboardingState {
  return buildSnapshot();
}

export function subscribeOnboarding(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOnboardingTour(): OnboardingState {
  return useSyncExternalStore(subscribeOnboarding, () => cachedSnapshot, () => cachedSnapshot);
}

export function startOnboardingTour({ startIndex = 0 }: { startIndex?: number } = {}): OnboardingState {
  stepIndex = clampStepIndex(startIndex);
  active = true;
  store.setUI({ tab: ONBOARDING_STEPS[stepIndex].tab, editingWorkoutId: null });
  notify();
  return getOnboardingState();
}

export function nextOnboardingStep(): OnboardingState {
  if (!active) return getOnboardingState();
  if (stepIndex >= ONBOARDING_STEPS.length - 1) {
    completeOnboarding();
    return getOnboardingState();
  }
  stepIndex = clampStepIndex(stepIndex + 1);
  store.setUI({ tab: ONBOARDING_STEPS[stepIndex].tab, editingWorkoutId: null });
  notify();
  return getOnboardingState();
}

export function prevOnboardingStep(): OnboardingState {
  if (!active) return getOnboardingState();
  const prevIdx = clampStepIndex(stepIndex - 1);
  if (prevIdx === stepIndex) return getOnboardingState();
  stepIndex = prevIdx;
  store.setUI({ tab: ONBOARDING_STEPS[stepIndex].tab, editingWorkoutId: null });
  notify();
  return getOnboardingState();
}

export function skipOnboardingTour(): OnboardingState {
  completeOnboarding();
  return getOnboardingState();
}

export function finishOnboardingTour(): OnboardingState {
  completeOnboarding();
  return getOnboardingState();
}
