import React, { useContext, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme/tokens';
import type { ToastMessage } from '@/types/models';
import { dismissToast, subscribeToasts } from '@/utils/toast';

export function ToastStack(): React.JSX.Element | null {
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    return subscribeToasts(setToasts);
  }, []);

  if (!toasts.length) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        { top: insets.top + spacing.sm }
      ]}
    >
      {toasts.map((toast) => (
        <TouchableOpacity
          key={toast.id}
          activeOpacity={0.85}
          onPress={() => dismissToast(toast.id)}
          accessibilityRole="alert"
          style={[styles.toast, toast.isError && styles.toastError]}
        >
          <Text style={[styles.text, toast.isError && styles.textError]}>
            {toast.message}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 100,
    gap: spacing.xs + 2,
    alignItems: 'center'
  },
  toast: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12
  },
  toastError: {
    backgroundColor: '#261415',
    borderColor: colors.dangerBorder
  },
  text: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center'
  },
  textError: {
    color: colors.dangerText
  }
});
