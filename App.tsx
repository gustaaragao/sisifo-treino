import React, { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus, StyleSheet, Text, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandMarkSvg } from '@/components/BrandMarkSvg';
import { OnboardingTour } from '@/components/OnboardingTour';
import { RestTimerBar } from '@/components/RestTimerBar';
import { ToastStack } from '@/components/ToastStack';
import { UpdateBanner } from '@/components/UpdateBanner';
import { store, useAppStore } from '@/core/store';
import { AppNavigator } from '@/navigation/AppNavigator';
import { initAppUpdater } from '@/services/app-updater';
import { restTimer } from '@/services/rest-timer';
import { colors, spacing } from '@/theme/tokens';
import { showToast } from '@/utils/toast';

const KEEP_AWAKE_TAG = 'sisifo_active_workout';

export default function App(): React.JSX.Element {
  const snap = useAppStore();
  const migrationToastShownRef = useRef(false);

  // Bootstrap inicial: store, timer persistente e updater nativo
  useEffect(() => {
    let cleanupUpdater: (() => void) | null = null;
    let mounted = true;

    const bootstrap = async (): Promise<void> => {
      await store.init();
      await restTimer.restoreFromStorage().catch(() => {});
      if (!mounted) return;
      cleanupUpdater = initAppUpdater();
    };

    void bootstrap();

    return () => {
      mounted = false;
      if (cleanupUpdater) cleanupUpdater();
    };
  }, []);

  // Notifica migração automática v1.x -> v2.0 uma única vez
  useEffect(() => {
    if (snap.initialized && store.migratedFromLegacy && !migrationToastShownRef.current) {
      migrationToastShownRef.current = true;
      showToast('Treinos v1.x migrados com sucesso!', false, 4000);
    }
  }, [snap.initialized]);

  // KeepAwake durante treino ativo quando habilitado nos ajustes
  const shouldKeepAwake = Boolean(
    snap.initialized && snap.state.activeSession && snap.state.settings.keepScreenOn !== false
  );

  useEffect(() => {
    if (shouldKeepAwake) {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    } else {
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [shouldKeepAwake]);

  // Persistência defensiva ao enviar app para background/inactive
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus): void => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (store.initialized) {
          store.persist({ render: false, reason: 'background' });
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  if (!snap.initialized) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={colors.bg} />
        <View style={styles.splash}>
          <BrandMarkSvg size={64} />
          <Text style={styles.splashTitle}>Sísifo Treino</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={colors.bg} />
      <View style={styles.root}>
        <AppNavigator />
        <UpdateBanner />
        <RestTimerBar />
        <OnboardingTour />
        <ToastStack />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg
  },
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md
  },
  splashTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3
  }
});
