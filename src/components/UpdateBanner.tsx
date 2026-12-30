import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/Button';
import { applyAppUpdate, useAppUpdater } from '@/services/app-updater';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';

export function UpdateBanner(): React.JSX.Element | null {
  const updater = useAppUpdater();
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  const shouldShow =
    updater.supported
    && updater.updateAvailable
    && (updater.updatePhase === 'ready'
      || updater.updatePhase === 'downloading'
      || updater.updatePhase === 'applying');

  const versionKey = updater.remoteVersion || 'latest';

  if (!shouldShow || (updater.updatePhase === 'ready' && dismissedVersion === versionKey)) {
    return null;
  }

  const isBusy = updater.updatePhase === 'downloading' || updater.updatePhase === 'applying';
  const pct = Math.max(0, Math.min(100, Math.round(updater.downloadProgress || 0)));

  const actionTitle = updater.updatePhase === 'downloading'
    ? (pct > 0 ? `${pct}%` : 'Baixando...')
    : updater.updatePhase === 'applying'
      ? 'Instalando...'
      : 'Atualizar';

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {updater.remoteVersion
            ? `Nova versão v${updater.remoteVersion}`
            : 'Nova versão disponível'}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          Seus treinos e histórico serão mantidos.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          title={actionTitle}
          variant="primary"
          size="sm"
          disabled={isBusy}
          onPress={() => {
            applyAppUpdate();
          }}
        />
        {!isBusy ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setDismissedVersion(versionKey)}
            accessibilityRole="button"
            accessibilityLabel="Dispensar aviso"
            style={styles.dismissBtn}
          >
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path
                d="M6 6L18 18M18 6L6 18"
                stroke={colors.textMuted}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  title: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  dismissBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
