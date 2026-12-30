import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheetModal, Button, Card } from '@/components/ui';
import { useAppStore } from '@/core/store';
import {
  analyzeBackupImport,
  parseBackupJSON,
  readBackupFromClipboard
} from '@/services/backup';
import { colors, radius, spacing } from '@/theme/tokens';
import type { AppState } from '@/types/models';
import { showToast } from '@/utils/toast';

export interface BackupImportModalProps {
  visible: boolean;
  mode: 'choice' | 'paste' | null;
  incomingState?: Partial<AppState> | null;
  onClose: () => void;
  onParsedPaste?: (candidate: Partial<AppState>) => void;
  onMerge?: () => void;
  onReplace?: () => void;
}

export function BackupImportModal({
  visible,
  mode,
  incomingState = null,
  onClose,
  onParsedPaste,
  onMerge,
  onReplace
}: BackupImportModalProps): React.JSX.Element {
  const { state } = useAppStore();
  const [pasteText, setPasteText] = useState('');
  const [readingClipboard, setReadingClipboard] = useState(false);

  useEffect(() => {
    if (visible && mode === 'paste') {
      setPasteText('');
      setReadingClipboard(false);
    }
  }, [visible, mode]);

  const importInfo = useMemo(() => {
    if (!incomingState) return null;
    return analyzeBackupImport(state, incomingState);
  }, [state, incomingState]);

  const handleReadClipboard = async () => {
    setReadingClipboard(true);
    try {
      const text = await readBackupFromClipboard();
      if (text) {
        setPasteText(text);
        showToast('Conteúdo colado!');
      } else {
        showToast('Área de transferência vazia.', true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Toque e segure no campo para colar manualmente.';
      showToast(msg, true);
    } finally {
      setReadingClipboard(false);
    }
  };

  const handleAnalyzePaste = () => {
    try {
      const candidate = parseBackupJSON(pasteText);
      onClose();
      onParsedPaste?.(candidate);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON inválido.';
      showToast(msg, true);
    }
  };

  if (mode === 'paste') {
    const footer = (
      <View style={styles.footerRow}>
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={onClose}
          style={styles.footerBtn}
        />
        <Button
          title="Continuar"
          variant="primary"
          onPress={handleAnalyzePaste}
          style={styles.footerBtn}
        />
      </View>
    );

    return (
      <BottomSheetModal
        visible={visible && mode === 'paste'}
        title="Colar backup JSON"
        onClose={onClose}
        footer={footer}
      >
        <Text style={styles.description}>
          Cole o texto do backup copiado do WhatsApp, Notas ou outro aparelho.
        </Text>

        <View style={styles.clipBtnWrap}>
          <Button
            title={readingClipboard ? 'Lendo...' : 'Colar da área de transferência'}
            variant="secondary"
            size="sm"
            block
            disabled={readingClipboard}
            onPress={() => { void handleReadClipboard(); }}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Conteúdo JSON</Text>
          <TextInput
            value={pasteText}
            onChangeText={setPasteText}
            placeholder='{"app":"Sísifo Treino","data":{...}}'
            placeholderTextColor={colors.textSubtle}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            textAlignVertical="top"
            style={styles.jsonInput}
          />
        </View>
      </BottomSheetModal>
    );
  }

  return (
    <BottomSheetModal
      visible={visible && mode === 'choice' && Boolean(importInfo)}
      title="Como deseja importar este backup?"
      onClose={onClose}
    >
      {importInfo ? (
        <View>
          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Fichas no arquivo</Text>
              <Text style={styles.statValue}>{importInfo.incomingTotalPlans}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Treinos no arquivo</Text>
              <Text style={styles.statValue}>{importInfo.incomingTotalSessions}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Treinos novos</Text>
              <Text style={[styles.statValue, styles.highlightValue]}>+{importInfo.newSessions}</Text>
            </View>
          </View>

          <Card variant="surface" style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Resumo ao mesclar</Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletText}>
                - <Text style={styles.bulletStrong}>+{importInfo.newSessions}</Text> treino(s) inédito(s) serão adicionados ao seu histórico atual ({importInfo.existingSessions} duplicado(s) ignorado(s)).
              </Text>
              <Text style={styles.bulletText}>
                - <Text style={styles.bulletStrong}>{importInfo.newPlans}</Text> ficha(s) nova(s) adicionada(s)
                {importInfo.conflictingPlans > 0
                  ? (
                    <>
                      {' '}e <Text style={styles.bulletStrong}>{importInfo.conflictingPlans}</Text> ficha(s) diferente(s) salvas como cópia "(Importada)" sem apagar a sua
                    </>
                  )
                  : null}.
              </Text>
              <Text style={styles.bulletText}>
                - Um ponto de restauração automático será criado antes da importação.
              </Text>
            </View>
          </Card>

          <View style={styles.actionsStack}>
            <Button
              title="Mesclar com meus dados (Recomendado)"
              variant="primary"
              block
              onPress={() => {
                onClose();
                onMerge?.();
              }}
            />
            <Button
              title="Substituir todos os dados deste aparelho"
              variant="danger"
              block
              onPress={() => {
                onClose();
                onReplace?.();
              }}
            />
            <Button
              title="Cancelar"
              variant="secondary"
              block
              onPress={onClose}
            />
          </View>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  description: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.md
  },
  clipBtnWrap: {
    marginBottom: spacing.md
  },
  field: {
    marginBottom: spacing.sm
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6
  },
  jsonInput: {
    minHeight: 150,
    maxHeight: 260,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    gap: 4
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600'
  },
  statValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums']
  },
  highlightValue: {
    color: colors.primary
  },
  summaryCard: {
    padding: spacing.md,
    marginBottom: spacing.lg
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6
  },
  bulletList: {
    gap: 6
  },
  bulletText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19
  },
  bulletStrong: {
    color: colors.text,
    fontWeight: '700'
  },
  actionsStack: {
    gap: spacing.sm,
    paddingBottom: spacing.xs
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  footerBtn: {
    flex: 1
  }
});
