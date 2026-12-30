import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

export interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'highlight' | 'active' | 'surface';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({
  children,
  variant = 'default',
  style,
  testID
}: CardProps): React.JSX.Element {
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        variant === 'highlight' && styles.highlight,
        variant === 'active' && styles.active,
        variant === 'surface' && styles.surface,
        style
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.xl
  },
  highlight: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.primaryBorder
  },
  active: {
    backgroundColor: colors.bgElevated,
    borderColor: colors.primary,
    borderWidth: 1.5
  },
  surface: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderStrong
  }
});
