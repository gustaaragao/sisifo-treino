import React, { useContext, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { restTimer } from '@/services/rest-timer';
import { colors, NAV_HEIGHT, radius, spacing } from '@/theme/tokens';
import type { RestTimerSnapshot } from '@/types/models';
import { formatClock } from '@/utils/format';

export function RestTimerBar(): React.JSX.Element | null {
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const [snap, setSnap] = useState<RestTimerSnapshot>(() => restTimer.getSnapshot());

  useEffect(() => {
    return restTimer.subscribe(setSnap);
  }, []);

  if (!snap.active) return null;

  const pct = snap.totalSeconds > 0
    ? Math.max(0, Math.min(100, (snap.remainingSeconds / snap.totalSeconds) * 100))
    : 0;
  const fillWidth = `${snap.finished ? 100 : pct}%` as const;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { bottom: NAV_HEIGHT + insets.bottom + spacing.sm }
      ]}
    >
      <View
        style={[styles.bar, snap.finished && styles.barFinished]}
        accessibilityRole="timer"
        accessibilityLabel="Cronômetro de descanso"
      >
        <View style={styles.topRow}>
          <View style={styles.info}>
            <Text style={styles.label} numberOfLines={1}>
              {snap.finished ? 'Descanso concluído! Bora próxima série' : snap.label}
            </Text>
            <Text style={[styles.time, snap.finished && styles.timeFinished]}>
              {snap.finished ? '00:00' : formatClock(snap.remainingSeconds)}
            </Text>
          </View>

          <View style={styles.actions}>
            <Button
              title="-15s"
              variant="secondary"
              size="sm"
              onPress={() => restTimer.adjust(-15)}
              accessibilityLabel="Reduzir 15 segundos"
              style={styles.compactBtn}
            />
            <Button
              title="+15s"
              variant="secondary"
              size="sm"
              onPress={() => restTimer.adjust(15)}
              accessibilityLabel="Adicionar 15 segundos"
              style={styles.compactBtn}
            />
            <Button
              title={snap.paused ? 'Retomar' : 'Pausar'}
              variant="secondary"
              size="sm"
              disabled={snap.finished}
              onPress={() => restTimer.togglePause()}
              accessibilityLabel={snap.paused ? 'Retomar descanso' : 'Pausar descanso'}
              style={styles.compactBtn}
            />
            <Button
              title="OK"
              variant="primary"
              size="sm"
              onPress={() => restTimer.stop()}
              accessibilityLabel="Fechar cronômetro"
              style={styles.compactBtn}
            />
          </View>
        </View>

        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              snap.finished && styles.fillFinished,
              { width: fillWidth }
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 40
  },
  bar: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10
  },
  barFinished: {
    borderColor: colors.text,
    backgroundColor: colors.bgSurface
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap'
  },
  info: {
    flex: 1,
    minWidth: 110,
    gap: 2
  },
  label: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  time: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums']
  },
  timeFinished: {
    color: colors.gold
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap'
  },
  compactBtn: {
    paddingHorizontal: spacing.sm + 2
  },
  track: {
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.bgInput,
    overflow: 'hidden'
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.full
  },
  fillFinished: {
    backgroundColor: colors.text
  }
});
