import React, { useContext } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl';
import { store, useAppStore } from '@/core/store';
import {
  finishOnboardingTour,
  nextOnboardingStep,
  prevOnboardingStep,
  skipOnboardingTour,
  useOnboardingTour
} from '@/services/onboarding-tour';
import { colors, radius, spacing } from '@/theme/tokens';
import type { WeightUnit } from '@/types/models';
import { formatNumber } from '@/utils/format';

const UNIT_OPTIONS: readonly SegmentedOption<WeightUnit>[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' }
];

const STEP_OPTIONS: readonly SegmentedOption<number>[] = [
  { value: 1, label: '1' },
  { value: 2.5, label: '2,5' },
  { value: 5, label: '5' }
];

export function OnboardingTour(): React.JSX.Element | null {
  const tour = useOnboardingTour();
  const { state } = useAppStore();
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const { height: windowHeight } = useWindowDimensions();

  if (!tour.active) return null;

  const isFirst = tour.stepIndex === 0;
  const isLast = tour.stepIndex >= tour.totalSteps - 1;
  const progressPct = `${Math.round(((tour.stepIndex + 1) / tour.totalSteps) * 100)}%` as const;
  const maxCardHeight = Math.max(280, windowHeight - insets.top - insets.bottom - spacing.xxl * 2);

  const handleChangeUnit = (unit: WeightUnit) => {
    store.state.settings.unit = unit;
    if (store.state.activeSession) {
      store.state.activeSession.unit = unit;
    }
    store.persist({ render: true });
  };

  const handleChangeStep = (weightStep: number) => {
    store.state.settings.weightStep = weightStep;
    store.persist({ render: true });
  };

  const currentUnit = state.settings.unit;
  const currentStep = STEP_OPTIONS.some((o) => o.value === state.settings.weightStep)
    ? state.settings.weightStep
    : 2.5;

  return (
    <Modal
      visible={tour.active}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => skipOnboardingTour()}
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(spacing.xl, insets.top + spacing.md),
            paddingBottom: Math.max(spacing.xl, insets.bottom + spacing.md)
          }
        ]}
      >
        <View style={[styles.card, { maxHeight: maxCardHeight }]}>
          {/* Cabeçalho fixo */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Badge
                label={`Passo ${tour.stepIndex + 1} de ${tour.totalSteps}`}
                variant="primary"
              />
              <Button
                title="Pular"
                variant="ghost"
                size="sm"
                onPress={() => skipOnboardingTour()}
                accessibilityLabel="Pular tour inicial"
              />
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: progressPct }]} />
            </View>
          </View>

          {/* Conteúdo rolável */}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>{tour.step.title}</Text>
            <Text style={styles.description}>{tour.step.description}</Text>

            {tour.step.tips.length > 0 ? (
              <View style={styles.tipsBox}>
                {tour.step.tips.map((tip, idx) => (
                  <View key={idx} style={styles.tipRow}>
                    <View style={styles.tipBullet} />
                    <Text style={styles.tipText}>{tip}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {tour.step.interactiveSetup ? (
              <View style={styles.setupBox}>
                <View style={styles.setupField}>
                  <Text style={styles.setupLabel}>Unidade de peso</Text>
                  <SegmentedControl
                    options={UNIT_OPTIONS}
                    value={currentUnit}
                    onChange={handleChangeUnit}
                  />
                </View>

                <View style={styles.setupField}>
                  <Text style={styles.setupLabel}>
                    Passo dos botões de ajuste ({formatNumber(currentStep, 1)} {currentUnit})
                  </Text>
                  <SegmentedControl
                    options={STEP_OPTIONS}
                    value={currentStep}
                    onChange={handleChangeStep}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Rodapé fixo */}
          <View style={styles.footer}>
            <Button
              title="Anterior"
              variant="secondary"
              disabled={isFirst}
              onPress={() => prevOnboardingStep()}
              style={styles.footerBtn}
            />
            <Button
              title={isLast ? 'Concluir' : 'Próximo'}
              variant="primary"
              onPress={() => {
                if (isLast) finishOnboardingTour();
                else nextOnboardingStep();
              }}
              style={styles.footerBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md
  },
  header: {
    gap: spacing.sm
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  progressTrack: {
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.bgInput,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary
  },
  body: {
    flexShrink: 1
  },
  bodyContent: {
    gap: spacing.md,
    paddingVertical: spacing.xs
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26
  },
  description: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22
  },
  tipsBox: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  tipBullet: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    marginTop: 7
  },
  tipText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    lineHeight: 19
  },
  setupBox: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md
  },
  setupField: {
    gap: spacing.xs + 2
  },
  setupLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border
  },
  footerBtn: {
    flex: 1
  }
});
