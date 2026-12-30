import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OnboardingTour } from '@/components/OnboardingTour';
import { createDefaultState } from '@/core/default-data';
import { setStorageAdapter } from '@/core/storage';
import { store } from '@/core/store';
import { ChangelogScreen } from '@/screens/ChangelogScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { PlansScreen } from '@/screens/PlansScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { WorkoutScreen } from '@/screens/WorkoutScreen';
import { startOnboardingTour } from '@/services/onboarding-tour';
import { startSessionNow } from '@/services/workout-session';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 }
};

function renderWithSafeArea(ui: React.ReactElement) {
  return render(<SafeAreaProvider initialMetrics={initialMetrics}>{ui}</SafeAreaProvider>);
}

beforeEach(() => {
  const map = new Map<string, string>();
  setStorageAdapter({
    async getItem(k) { return map.get(k) ?? null; },
    async setItem(k, v) { map.set(k, v); },
    async removeItem(k) { map.delete(k); }
  });
  store.state = createDefaultState();
  store.initialized = true;
  store.notify('reset');
});

test('HomeScreen renderiza título, banner de onboarding não-bloqueante e treinos', () => {
  const { getByText } = renderWithSafeArea(<HomeScreen />);
  expect(getByText('Sísifo Treino')).toBeTruthy();
  expect(getByText('Fazer tour guiado')).toBeTruthy();
  expect(getByText('Esta semana')).toBeTruthy();
});

test('WorkoutScreen inicia e renderiza modo treino ativo com controles', () => {
  startSessionNow(store.getWorkouts()[0]);
  const { getByText } = renderWithSafeArea(<WorkoutScreen />);
  expect(getByText(store.getWorkouts()[0].name)).toBeTruthy();
  expect(getByText('Finalizar')).toBeTruthy();
  expect(getByText('Descartar')).toBeTruthy();
});

test('PlansScreen, HistoryScreen e SettingsScreen renderizam sem erros', async () => {
  const plans = renderWithSafeArea(<PlansScreen onOpenWorkoutExercises={() => {}} />);
  expect(plans.getByText('Fichas')).toBeTruthy();

  const history = renderWithSafeArea(<HistoryScreen />);
  expect(history.getByText(/Histórico/)).toBeTruthy();

  const settings = renderWithSafeArea(<SettingsScreen onOpenChangelog={() => {}} />);
  await waitFor(() => {
    expect(settings.getByText('Configurações')).toBeTruthy();
    expect(settings.getByText('Histórico de versões')).toBeTruthy();
  });
});

test('ChangelogScreen filtra releases e restaura estado vazio', () => {
  const onBack = jest.fn();
  const { getByText, getAllByText, getByPlaceholderText } = renderWithSafeArea(<ChangelogScreen onBack={onBack} />);
  expect(getByText('Histórico de versões')).toBeTruthy();
  expect(getByText('v1.7.0')).toBeTruthy();

  const search = getByPlaceholderText(/Buscar/);
  fireEvent.changeText(search, 'zzz-inexistente');
  expect(getAllByText(/Nenhuma/).length).toBeGreaterThan(0);
  fireEvent.press(getByText('Limpar filtros'));
  expect(getByText('v1.7.0')).toBeTruthy();
});

test('OnboardingTour percorre passos e conclui', () => {
  startOnboardingTour();
  const { getByText } = renderWithSafeArea(<OnboardingTour />);
  expect(getByText('Bem-vindo ao Sísifo Treino')).toBeTruthy();
  fireEvent.press(getByText('Próximo'));
  expect(getByText('Treino do dia e constância')).toBeTruthy();
  fireEvent.press(getByText('Pular'));
  expect(store.state.settings.onboardingCompleted).toBe(true);
});
