import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { Button } from '@/components/ui/Button';
import { colors, spacing } from '@/theme/tokens';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel
}: ConfirmDialogProps): React.JSX.Element {
  return (
    <BottomSheetModal
      visible={visible}
      title={title}
      onClose={onCancel}
      maxHeightRatio={0.6}
      footer={
        <View style={styles.footerRow}>
          <Button
            title={cancelText}
            variant="secondary"
            onPress={onCancel}
            style={styles.btn}
          />
          <Button
            title={confirmText}
            variant={danger ? 'dangerSolid' : 'primary'}
            onPress={onConfirm}
            style={styles.btn}
          />
        </View>
      }
    >
      <Text style={styles.message}>{message}</Text>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  message: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22
  },
  footerRow: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm
  },
  btn: {
    flex: 1
  }
});
