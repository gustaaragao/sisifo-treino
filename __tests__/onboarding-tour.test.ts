import { createDefaultState } from '@/core/default-data';
import { setStorageAdapter } from '@/core/storage';
import { store } from '@/core/store';
import {
  finishOnboardingTour,
  getOnboardingState,
  nextOnboardingStep,
  ONBOARDING_STEPS,
  prevOnboardingStep,
  skipOnboardingTour,
  startOnboardingTour
} from '@/services/onboarding-tour';

beforeEach(() => {
  const map = new Map<string, string>();
  setStorageAdapter({
    async getItem(k) { return map.get(k) ?? null; },
    async setItem(k, v) { map.set(k, v); },
    async removeItem(k) { map.delete(k); }
  });
  store.state = createDefaultState();
});

test('ONBOARDING_STEPS possui 7 passos sem emojis', () => {
  expect(ONBOARDING_STEPS).toHaveLength(7);
  const emojiRe = /\p{Extended_Pictographic}/u;
  for (const s of ONBOARDING_STEPS) {
    expect(emojiRe.test(s.title)).toBe(false);
    expect(emojiRe.test(s.description)).toBe(false);
  }
});

test('fluxo completo do tour navega entre todas as abas e persiste onboardingCompleted', () => {
  startOnboardingTour();
  const visited = [getOnboardingState().step.tab];
  for (let i = 0; i < 6; i++) {
    nextOnboardingStep();
    visited.push(getOnboardingState().step.tab);
  }
  expect(visited).toEqual(['home', 'home', 'workout', 'plans', 'history', 'settings', 'home']);

  prevOnboardingStep();
  expect(getOnboardingState().stepIndex).toBe(5);
  nextOnboardingStep();
  finishOnboardingTour();
  expect(getOnboardingState().active).toBe(false);
  expect(store.state.settings.onboardingCompleted).toBe(true);

  startOnboardingTour();
  skipOnboardingTour();
  expect(getOnboardingState().active).toBe(false);
});
