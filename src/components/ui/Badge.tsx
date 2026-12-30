import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

export interface BadgeProps {
  label: string;
  variant?: 'default' | 'primary' | 'gold' | 'accent' | 'warmup' | 'danger';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Badge({
  label,
  variant = 'default',
  style,
  textStyle
}: BadgeProps): React.JSX.Element {
  return (
    <View style={[styles.base, variantStyles[variant], style]}>
      <Text numberOfLines={1} style={[styles.text, textVariantStyles[variant], textStyle]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  }
});

const variantStyles: Record<NonNullable<BadgeProps['variant']>, ViewStyle> = StyleSheet.create({
  default: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderStrong
  },
  primary: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  gold: {
    backgroundColor: colors.goldSoft,
    borderColor: colors.goldBorder
  },
  accent: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder
  },
  warmup: {
    backgroundColor: colors.warmupSoft,
    borderColor: colors.warmupBorder
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder
  }
});

const textVariantStyles: Record<NonNullable<BadgeProps['variant']>, TextStyle> = StyleSheet.create({
  default: {
    color: colors.textMuted
  },
  primary: {
    color: colors.text
  },
  gold: {
    color: colors.gold
  },
  accent: {
    color: colors.text
  },
  warmup: {
    color: colors.warmup
  },
  danger: {
    color: colors.dangerText
  }
});
