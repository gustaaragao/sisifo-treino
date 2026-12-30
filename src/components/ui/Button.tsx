import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from 'react-native';

import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid' | 'gold';
  size?: 'md' | 'sm';
  block?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = 'secondary',
  size = 'md',
  block = false,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
  testID
}: ButtonProps): React.JSX.Element {
  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.75}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      style={[
        styles.base,
        size === 'sm' ? styles.sizeSm : styles.sizeMd,
        variantStyles[variant],
        block && styles.block,
        disabled && styles.disabled,
        style
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          textVariantStyles[variant],
          textStyle
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row'
  },
  sizeMd: {
    minHeight: 46,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md
  },
  sizeSm: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  block: {
    width: '100%'
  },
  disabled: {
    opacity: 0.45
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.1
  },
  textMd: {
    fontSize: 15
  },
  textSm: {
    fontSize: 13
  }
});

const variantStyles: Record<NonNullable<ButtonProps['variant']>, ViewStyle> = StyleSheet.create({
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  secondary: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderStrong
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent'
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder
  },
  dangerSolid: {
    backgroundColor: colors.danger,
    borderColor: colors.danger
  },
  gold: {
    backgroundColor: colors.goldSoft,
    borderColor: colors.goldBorder
  }
});

const textVariantStyles: Record<NonNullable<ButtonProps['variant']>, TextStyle> = StyleSheet.create({
  primary: {
    color: colors.onPrimary
  },
  secondary: {
    color: colors.text
  },
  ghost: {
    color: colors.textMuted
  },
  danger: {
    color: colors.dangerText
  },
  dangerSolid: {
    color: colors.text
  },
  gold: {
    color: colors.gold
  }
});
