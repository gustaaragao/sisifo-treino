import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BackupImportModal } from '@/components/modals';
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  SegmentedControl
} from '@/components/ui';
import { TABS } from '@/core/constants';
import {
  buildLibraryFromWorkouts,
  createDefaultRestDays,
  createDefaultWorkouts,
  DEFAULT_PLAN_NAME
} from '@/core/default-data';
import { storage } from '@/core/storage';
import { store, useAppStore } from '@/core/store';
import {
  applyAppUpdate,
  checkForAppUpdates,
  useAppUpdater
} from '@/services/app-updater';
import {
  copyBackupToClipboard,
  exportSessionsCSV,
  getBackupHealth,
  mergeBackupState,
  parseBackupJSON,
  parseExternalCSV,
  pickTextFileForImport,
  shareBackupJSON
} from '@/services/backup';
import { startOnboardingTour } from '@/services/onboarding-tour';
import { restTimer } from '@/services/rest-timer';
import { clearStopwatches } from '@/services/workout-session';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type {
  AppState,
  EffortScale,
  OneRepMaxFormula,
  SnapshotEntry,
  WeightUnit
} from '@/types/models';
import { triggerHaptic, triggerVibration } from '@/utils/feedback';
import { formatSnapshotDate } from '@/utils/format';
import { uid } from '@/utils/id';
import { showToast } from '@/utils/toast';
import { convertWeight } from '@/utils/workout-math';

const REASON_LABELS: Record<string, string> = {
  workout_finish: 'Treino salvo',
  before_import: 'Antes de importar',
  before_migration: 'Antes de atualizar ficha',
  before_wipe: 'Antes de apagar tudo',
  before_restore: 'Antes de restaurar',
  manual: 'Manual'
};

export interface SettingsScreenProps {
  navigation?: { navigate: (route: 'Changelog') => void };
  onOpenChangelog?: () => void;
}

export function SettingsScreen({
  navigation,
  onOpenChangelog
}: SettingsScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const updater = useAppUpdater();
  const s = snap.state.settings;

  const [restInput, setRestInput] = useState(String(s.defaultRest || 90));
  const [backupMoreOpen, setBackupMoreOpen] = useState(false);
  const [dangerZoneOpen, setDangerZoneOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<SnapshotEntry[]>([]);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);

  const [importModalState, setImportModalState] = useState<{
    visible: boolean;
    mode: 'choice' | 'paste';
    incoming?: Partial<AppState>;
  }>({ visible: false, mode: 'choice' });

  const [restoreSnapshotTarget, setRestoreSnapshotTarget] = useState<SnapshotEntry | null>(null);
  const [confirmRestoreDefault, setConfirmRestoreDefault] = useState(false);
  const [confirmWipeAll, setConfirmWipeAll] = useState(false);

  useEffect(() => {
    setRestInput(String(s.defaultRest || 90));
  }, [s.defaultRest]);

  const loadSnapshots = useCallback(async () => {
    const list = await storage.listSnapshots();
    setSnapshots(list);
  }, []);

  useEffect(() => {
    void loadSnapshots();
  }, [loadSnapshots, snap.version]);

  const health = getBackupHealth(snap.state);
  const lastBackupText = health.lastBackupAt
    ? `Último backup: ${formatSnapshotDate(health.lastBackupAt)}`
    : 'Nenhum backup exportado ainda';

  const markBackupDone = (): void => {
    store.state.settings.lastBackupAt = new Date().toISOString();
    store.persist({ render: true });
  };

  const handleUnitChange = (nextUnit: WeightUnit): void => {
    const prevUnit = store.state.settings.unit;
    if (prevUnit === nextUnit) return;
    store.state.settings.unit = nextUnit;

    if (store.state.activeSession && store.state.activeSession.unit !== nextUnit) {
      const active = store.state.activeSession;
      active.exercises.forEach((ex) => {
        if (ex.type === 'timed') return;
        ex.sets.forEach((st) => {
          st.weight = convertWeight(st.weight, active.unit, nextUnit);
        });
      });
      active.unit = nextUnit;
    }
    store.persist({ render: true });
    showToast(`Unidade alterada para ${nextUnit}.`);
  };

  const handleStepChange = (val: string): void => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return;
    store.state.settings.weightStep = num;
    store.persist({ render: true });
  };

  const handleEffortScaleChange = (scale: EffortScale): void => {
    store.state.settings.effortScale = scale;
    store.persist({ render: true });
  };

  const handleOrmFormulaChange = (formula: OneRepMaxFormula): void => {
    store.state.settings.oneRepMaxFormula = formula;
    store.persist({ render: true });
  };

  const handleDefaultRestChange = (text: string): void => {
    setRestInput(text);
    const num = Math.floor(Number(text));
    if (Number.isFinite(num) && num >= 10 && num <= 600) {
      store.state.settings.defaultRest = num;
      store.persist({ render: false });
    }
  };

  const handleDefaultRestPreset = (sec: number): void => {
    setRestInput(String(sec));
    store.state.settings.defaultRest = sec;
    store.persist({ render: true });
  };

  const handleToggle = (key: 'keepScreenOn' | 'soundEnabled' | 'vibrationEnabled', value: boolean): void => {
    store.state.settings[key] = value;
    store.persist({ render: true });
  };

  const handleShareBackup = async (): Promise<void> => {
    const res = await shareBackupJSON(store.state);
    if (res.ok) {
      markBackupDone();
      showToast('Backup JSON pronto para compartilhar!');
    } else {
      showToast(res.error || 'Não foi possível compartilhar backup.', true);
    }
  };

  const handleCopyBackup = async (): Promise<void> => {
    const res = await copyBackupToClipboard(store.state);
    if (res.ok) {
      markBackupDone();
      showToast('Backup JSON copiado para a área de transferência!');
    } else {
      showToast('Não foi possível copiar neste aparelho.', true);
    }
  };

  const handleExportCsv = async (): Promise<void> => {
    if (!store.state.sessions.length) {
      showToast('Finalize pelo menos um treino antes de exportar CSV.', true);
      return;
    }
    const res = await exportSessionsCSV(store.state);
    if (res.ok) {
      showToast('Planilha CSV pronta para compartilhar!');
    } else {
      showToast(res.error || 'Não foi possível exportar CSV.', true);
    }
  };

  const handleImportJsonFile = async (): Promise<void> => {
    try {
      const text = await pickTextFileForImport(['application/json', 'text/plain', '*/*']);
      if (!text) return;
      const parsed = parseBackupJSON(text);
      setImportModalState({ visible: true, mode: 'choice', incoming: parsed });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao ler arquivo JSON.', true);
    }
  };

  const handleImportCsvFile = async (): Promise<void> => {
    try {
      const text = await pickTextFileForImport(['text/csv', 'text/plain', '*/*']);
      if (!text) return;
      const parsed = parseExternalCSV(text, { defaultUnit: store.state.settings.unit });
      await storage.saveSnapshot(store.state, {
        reason: 'before_import',
        label: 'Antes de importar CSV'
      }).catch(() => {});
      const incomingState: Partial<AppState> = {
        plans: [],
        sessions: parsed.sessions
      };
      const { state: merged, report } = mergeBackupState(store.state, incomingState);
      store.setState(merged, { render: true });
      showToast(`CSV (${parsed.format.toUpperCase()}): +${report.sessionsAdded} sessão(ões) importada(s)!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao importar CSV.', true);
    }
  };

  const handleMergeBackup = async (): Promise<void> => {
    const candidate = importModalState.incoming;
    setImportModalState({ visible: false, mode: 'choice' });
    if (!candidate) return;
    await storage.saveSnapshot(store.state, {
      reason: 'before_import',
      label: 'Antes de mesclar backup'
    }).catch(() => {});
    const { state: merged, report } = mergeBackupState(store.state, candidate);
    store.setState(merged, { render: true });
    showToast(`Mesclado! +${report.sessionsAdded} treino(s) e +${report.plansAdded + report.plansDuplicated} ficha(s).`);
  };

  const handleReplaceBackup = async (): Promise<void> => {
    const candidate = importModalState.incoming;
    setImportModalState({ visible: false, mode: 'choice' });
    if (!candidate) return;
    await storage.saveSnapshot(store.state, {
      reason: 'before_import',
      label: 'Antes de substituir backup'
    }).catch(() => {});
    clearStopwatches();
    restTimer.stop();
    store.ui.editingWorkoutId = null;
    store.ui.selectedProgressExercise = '';
    store.ui.tab = TABS.HOME;
    store.setState(candidate, { render: true });
    showToast('Backup restaurado com sucesso!');
  };

  const handleCreateSnapshot = async (): Promise<void> => {
    await storage.saveSnapshot(store.state, {
      reason: 'manual',
      label: 'Ponto de restauração manual'
    });
    showToast('Ponto de restauração salvo!');
    void loadSnapshots();
  };

  const handleConfirmRestoreSnapshot = async (): Promise<void> => {
    const target = restoreSnapshotTarget;
    setRestoreSnapshotTarget(null);
    if (!target || !target.state) return;
    await storage.saveSnapshot(store.state, {
      reason: 'before_restore',
      label: 'Antes de restaurar snapshot'
    }).catch(() => {});
    clearStopwatches();
    restTimer.stop();
    store.ui.editingWorkoutId = null;
    store.ui.selectedProgressExercise = '';
    store.setState(target.state, { render: true });
    showToast('Estado restaurado com sucesso!');
  };

  const handleUpdatePress = (): void => {
    if (updater.updateAvailable && updater.updatePhase === 'ready') {
      applyAppUpdate();
      return;
    }
    const ok = checkForAppUpdates({ silent: false });
    if (!ok) {
      showToast('Atualização direta disponível apenas no APK Android.', true);
    }
  };

  const handleOpenChangelog = (): void => {
    if (onOpenChangelog) onOpenChangelog();
    else if (navigation) navigation.navigate('Changelog');
  };

  const handleConfirmRestoreDefault = (): void => {
    setConfirmRestoreDefault(false);
    const workouts = createDefaultWorkouts().map((w) => ({
      ...w,
      id: uid('w'),
      exercises: w.exercises.map((ex) => ({ ...ex, id: uid('ex') }))
    }));
    const restored = {
      id: uid('plan'),
      name: DEFAULT_PLAN_NAME,
      updatedAt: new Date().toISOString(),
      restDays: createDefaultRestDays(),
      workouts
    };
    store.state.plans.push(restored);
    store.state.activePlanId = restored.id;
    store.state.exerciseLibrary = buildLibraryFromWorkouts(workouts, store.state.exerciseLibrary);
    store.ui.tab = TABS.PLANS;
    store.persist({ render: true });
    showToast('Ficha padrão restaurada!');
  };

  const handleConfirmWipeAll = async (): Promise<void> => {
    setConfirmWipeAll(false);
    clearStopwatches();
    restTimer.stop();
    await store.resetAll();
    showToast('Dados apagados. Você ainda pode recuperar no Cofre Local.');
  };

  const isUpdateBusy =
    updater.updatePhase === 'checking'
    || updater.updatePhase === 'downloading'
    || updater.updatePhase === 'applying';

  let updateLabel = 'Verificar atualização';
  if (updater.updatePhase === 'checking') {
    updateLabel = 'Verificando...';
  } else if (updater.updatePhase === 'downloading') {
    updateLabel = updater.downloadProgress > 0
      ? `Baixando APK (${updater.downloadProgress}%)...`
      : 'Baixando APK...';
  } else if (updater.updatePhase === 'applying') {
    updateLabel = 'Abrindo instalador...';
  } else if (updater.updateAvailable && updater.updatePhase === 'ready') {
    updateLabel = updater.remoteVersion
      ? `Atualizar para v${updater.remoteVersion.replace(/^v/i, '')}`
      : 'Instalar atualização';
  }

  const healthColor = health.level === 'danger'
    ? colors.dangerText
    : health.level === 'warn'
      ? colors.warmup
      : colors.primaryHover;
  const healthBg = health.level === 'danger'
    ? colors.dangerSoft
    : health.level === 'warn'
      ? colors.warmupSoft
      : colors.primarySoft;
  const healthBorder = health.level === 'danger'
    ? colors.dangerBorder
    : health.level === 'warn'
      ? colors.warmupBorder
      : colors.primaryBorder;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm, paddingBottom: 112 }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Configurações</Text>
          <Text style={styles.pageSubtitle}>Treino, backup e dados locais</Text>
        </View>

        <Card>
          <Text style={styles.sectionLabel}>Preferências de treino</Text>

          <View style={styles.prefBlock}>
            <Text style={styles.fieldLabel}>Unidade</Text>
            <SegmentedControl<WeightUnit>
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' }
              ]}
              value={s.unit}
              onChange={handleUnitChange}
            />
          </View>

          <View style={styles.prefBlock}>
            <Text style={styles.fieldLabel}>Passo ({s.unit})</Text>
            <SegmentedControl<string>
              options={[
                { value: '1', label: '1' },
                { value: '2.5', label: '2,5' },
                { value: '5', label: '5' }
              ]}
              value={String(s.weightStep)}
              onChange={handleStepChange}
            />
          </View>

          <View style={styles.prefBlock}>
            <Text style={styles.fieldLabel}>Esforço</Text>
            <SegmentedControl<EffortScale>
              options={[
                { value: 'rir', label: 'RIR' },
                { value: 'rpe', label: 'RPE' },
                { value: 'off', label: 'Off' }
              ]}
              value={s.effortScale || 'rir'}
              onChange={handleEffortScaleChange}
            />
          </View>

          <View style={styles.prefBlock}>
            <Text style={styles.fieldLabel}>Fórmula 1RM</Text>
            <SegmentedControl<OneRepMaxFormula>
              options={[
                { value: 'epley', label: 'Epley' },
                { value: 'brzycki', label: 'Brzycki' }
              ]}
              value={s.oneRepMaxFormula || 'epley'}
              onChange={handleOrmFormulaChange}
            />
          </View>

          <View style={styles.prefBlock}>
            <Text style={styles.fieldLabel}>Descanso padrão (segundos)</Text>
            <View style={styles.restRow}>
              <TextInput
                style={[styles.restInput, styles.tabular]}
                value={restInput}
                onChangeText={handleDefaultRestChange}
                keyboardType="numeric"
                maxLength={3}
                accessibilityLabel="Descanso padrão em segundos"
              />
              <View style={styles.restPresets}>
                {[60, 90, 120].map((sec) => (
                  <Button
                    key={sec}
                    label={`${sec}s`}
                    variant={Number(s.defaultRest) === sec ? 'primary' : 'secondary'}
                    size="sm"
                    onPress={() => handleDefaultRestPreset(sec)}
                  />
                ))}
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Manter tela acesa no treino</Text>
              <Text style={styles.switchDesc}>Evita bloqueio enquanto há treino ativo</Text>
            </View>
            <Switch
              value={s.keepScreenOn !== false}
              onValueChange={(v) => handleToggle('keepScreenOn', v)}
              trackColor={{ false: colors.bgSurfaceHover, true: colors.primary }}
              thumbColor={colors.text}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Som no fim do descanso</Text>
              <Text style={styles.switchDesc}>Alerta sonoro quando o timer zera</Text>
            </View>
            <View style={styles.switchControls}>
              <Button
                label="Testar"
                variant="ghost"
                size="sm"
                onPress={() => {
                  triggerHaptic('success');
                  showToast('Teste de alerta sonoro enviado.');
                }}
              />
              <Switch
                value={s.soundEnabled !== false}
                onValueChange={(v) => handleToggle('soundEnabled', v)}
                trackColor={{ false: colors.bgSurfaceHover, true: colors.primary }}
                thumbColor={colors.text}
              />
            </View>
          </View>

          <View style={[styles.switchRow, styles.switchRowLast]}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Vibração no fim do descanso</Text>
              <Text style={styles.switchDesc}>Feedback tátil ao concluir séries e descanso</Text>
            </View>
            <View style={styles.switchControls}>
              <Button
                label="Testar"
                variant="ghost"
                size="sm"
                onPress={() => {
                  triggerVibration([180, 80, 180]);
                  showToast('Teste de vibração executado.');
                }}
              />
              <Switch
                value={s.vibrationEnabled !== false}
                onValueChange={(v) => handleToggle('vibrationEnabled', v)}
                trackColor={{ false: colors.bgSurfaceHover, true: colors.primary }}
                thumbColor={colors.text}
              />
            </View>
          </View>
        </Card>

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Backup e dados</Text>
            <Badge label={lastBackupText} />
          </View>

          <View style={[styles.healthBox, { backgroundColor: healthBg, borderColor: healthBorder }]}>
            <Text style={[styles.healthTitle, { color: healthColor }]}>{health.title}</Text>
            <Text style={styles.healthSubtitle}>{health.subtitle}</Text>
          </View>

          <Button
            label="Compartilhar backup (JSON)"
            variant="primary"
            block
            onPress={() => { void handleShareBackup(); }}
            style={styles.fullBtnSpacing}
          />

          <View style={styles.gridActions}>
            <Button
              label="Importar JSON"
              variant="secondary"
              size="sm"
              style={styles.gridActionItem}
              onPress={() => { void handleImportJsonFile(); }}
            />
            <Button
              label="Importar CSV (Strong/Hevy)"
              variant="secondary"
              size="sm"
              style={styles.gridActionItem}
              onPress={() => { void handleImportCsvFile(); }}
            />
          </View>

          <TouchableOpacity
            style={styles.accordionTrigger}
            onPress={() => setBackupMoreOpen((v) => !v)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ expanded: backupMoreOpen }}
          >
            <Text style={styles.accordionTitle}>Mais opções de backup e cofre local</Text>
            <View style={styles.accordionRight}>
              <Badge label={`${snapshots.length} salvo(s)`} />
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d={backupMoreOpen ? 'M18 15L12 9L6 15' : 'M6 9L12 15L18 9'}
                  stroke={colors.textMuted}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          </TouchableOpacity>

          {backupMoreOpen ? (
            <View style={styles.accordionBody}>
              <View style={styles.gridActions}>
                <Button
                  label="Copiar JSON"
                  variant="secondary"
                  size="sm"
                  style={styles.gridActionItem}
                  onPress={() => { void handleCopyBackup(); }}
                />
                <Button
                  label="Colar JSON"
                  variant="secondary"
                  size="sm"
                  style={styles.gridActionItem}
                  onPress={() => setImportModalState({ visible: true, mode: 'paste' })}
                />
                <Button
                  label="Exportar CSV"
                  variant="secondary"
                  size="sm"
                  style={styles.gridActionItem}
                  onPress={() => { void handleExportCsv(); }}
                />
              </View>

              <View style={styles.snapshotHeader}>
                <Text style={styles.sectionLabel}>Cofre local (Auto-Snapshots)</Text>
                <Button
                  label="+ Criar ponto"
                  variant="ghost"
                  size="sm"
                  onPress={() => { void handleCreateSnapshot(); }}
                />
              </View>

              {snapshots.length === 0 ? (
                <Text style={styles.emptySnapshots}>
                  Nenhum ponto de restauração salvo ainda.
                </Text>
              ) : (
                <View style={styles.snapshotList}>
                  {snapshots.map((item) => (
                    <View key={item.id} style={styles.snapshotItem}>
                      <View style={styles.snapshotInfo}>
                        <Text style={styles.snapshotTitle} numberOfLines={1}>
                          {item.label || REASON_LABELS[item.reason] || 'Ponto salvo'}
                        </Text>
                        <Text style={[styles.snapshotMeta, styles.tabular]}>
                          {formatSnapshotDate(item.createdAt)} · {item.stats?.sessionsCount ?? 0} treino(s)
                        </Text>
                      </View>
                      <Button
                        label="Restaurar"
                        variant="secondary"
                        size="sm"
                        onPress={() => setRestoreSnapshotTarget(item)}
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </Card>

        <Card>
          <View style={styles.sectionLabelRow}>
            <Text style={styles.sectionLabel}>Aplicativo</Text>
            <Badge label={`v${updater.currentVersion.replace(/^v/i, '')}`} />
          </View>

          <View style={styles.appBadgesRow}>
            <Badge label="100% Offline" variant="primary" />
            <Badge label={Platform.OS === 'android' ? 'Android' : 'iOS'} />
          </View>

          {updater.supported ? (
            <Button
              label={updateLabel}
              variant={updater.updateAvailable && updater.updatePhase === 'ready' ? 'primary' : 'secondary'}
              size="sm"
              block
              disabled={isUpdateBusy}
              onPress={handleUpdatePress}
              style={styles.fullBtnSpacing}
            />
          ) : null}

          {updater.statusMessage ? (
            <Text style={styles.statusText}>{updater.statusMessage}</Text>
          ) : null}

          <View style={styles.gridActions}>
            <Button
              label="Histórico de versões"
              variant="secondary"
              size="sm"
              style={styles.gridActionItem}
              onPress={handleOpenChangelog}
            />
            <Button
              label="Tour guiado"
              variant="secondary"
              size="sm"
              style={styles.gridActionItem}
              onPress={() => startOnboardingTour()}
            />
          </View>

          <Button
            label="Sobre o app"
            variant="ghost"
            size="sm"
            block
            onPress={() => setAboutModalOpen(true)}
            style={styles.aboutBtn}
          />

          <TouchableOpacity
            style={styles.accordionTrigger}
            onPress={() => setDangerZoneOpen((v) => !v)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ expanded: dangerZoneOpen }}
          >
            <Text style={styles.accordionTitle}>Restaurar ficha padrão ou apagar dados</Text>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path
                d={dangerZoneOpen ? 'M18 15L12 9L6 15' : 'M6 9L12 15L18 9'}
                stroke={colors.textMuted}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>

          {dangerZoneOpen ? (
            <View style={styles.accordionBody}>
              <Button
                label="Restaurar ficha padrão"
                variant="secondary"
                size="sm"
                block
                onPress={() => setConfirmRestoreDefault(true)}
              />
              <Button
                label="Apagar todos os dados"
                variant="danger"
                size="sm"
                block
                onPress={() => setConfirmWipeAll(true)}
              />
            </View>
          ) : null}
        </Card>
      </ScrollView>

      <BackupImportModal
        visible={importModalState.visible}
        mode={importModalState.mode}
        currentState={snap.state}
        incomingState={importModalState.incoming}
        onMerge={() => { void handleMergeBackup(); }}
        onReplace={() => { void handleReplaceBackup(); }}
        onParsed={(parsed) => {
          setImportModalState({ visible: true, mode: 'choice', incoming: parsed });
        }}
        onClose={() => setImportModalState({ visible: false, mode: 'choice' })}
      />

      <BottomSheetModal
        visible={aboutModalOpen}
        title="Sobre o Sísifo Treino"
        onClose={() => setAboutModalOpen(false)}
      >
        <Text style={styles.aboutText}>
          O Sísifo Treino é um diário de treinos 100% offline-first para Android e iOS, sem conta,
          sem anúncios e sem servidores externos.
        </Text>
        <View style={styles.aboutDetail}>
          <Text style={styles.aboutDetailTitle}>Seus dados no aparelho</Text>
          <Text style={styles.aboutDetailDesc}>
            Todas as fichas, séries e métricas ficam armazenadas localmente com proteção automática
            via Cofre Local (até 8 snapshots). Recomendamos exportar backups JSON periodicamente.
          </Text>
        </View>
        <Button
          label="Entendi"
          variant="primary"
          block
          onPress={() => setAboutModalOpen(false)}
        />
      </BottomSheetModal>

      <ConfirmDialog
        visible={restoreSnapshotTarget !== null}
        title="Restaurar ponto de recuperação?"
        message={
          restoreSnapshotTarget
            ? `Restaurar "${restoreSnapshotTarget.label}" (${formatSnapshotDate(restoreSnapshotTarget.createdAt)}, ${restoreSnapshotTarget.stats?.sessionsCount ?? 0} treino(s))? Um ponto do estado atual será salvo antes.`
            : ''
        }
        confirmText="Restaurar agora"
        onConfirm={() => { void handleConfirmRestoreSnapshot(); }}
        onCancel={() => setRestoreSnapshotTarget(null)}
      />

      <ConfirmDialog
        visible={confirmRestoreDefault}
        title="Adicionar ficha padrão PPL + Upper/Lower?"
        message="Será criada uma nova ficha com o plano Push/Pull/Legs + Upper/Lower (5x Low Volume) e ela ficará ativa. Suas fichas atuais e histórico serão mantidos."
        confirmText="Restaurar ficha padrão"
        onConfirm={handleConfirmRestoreDefault}
        onCancel={() => setConfirmRestoreDefault(false)}
      />

      <ConfirmDialog
        visible={confirmWipeAll}
        title="Apagar TODOS os dados?"
        message="Esta ação limpa suas fichas, treinos e histórico atual (um ponto de segurança automático será salvo no Cofre Local antes de apagar)."
        confirmText="Apagar tudo"
        danger
        onConfirm={() => { void handleConfirmWipeAll(); }}
        onCancel={() => setConfirmWipeAll(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md
  },
  pageHeader: {
    marginBottom: spacing.xs
  },
  pageTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4
  },
  pageSubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6
  },
  prefBlock: {
    marginTop: spacing.sm,
    gap: 6
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  restInput: {
    width: 84,
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center'
  },
  restPresets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  switchRowLast: {
    borderBottomWidth: 0
  },
  switchTextWrap: {
    flex: 1,
    minWidth: 0
  },
  switchTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  switchDesc: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  switchControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  healthBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  healthTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  healthSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 3
  },
  fullBtnSpacing: {
    marginBottom: spacing.sm
  },
  gridActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  gridActionItem: {
    flexGrow: 1,
    minWidth: 130
  },
  accordionTrigger: {
    minHeight: TOUCH_TARGET,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  accordionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    flex: 1
  },
  accordionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  accordionBody: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm
  },
  snapshotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs
  },
  emptySnapshots: {
    color: colors.textMuted,
    fontSize: 12
  },
  snapshotList: {
    gap: spacing.sm
  },
  snapshotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border
  },
  snapshotInfo: {
    flex: 1,
    minWidth: 0
  },
  snapshotTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  snapshotMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2
  },
  appBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: spacing.sm
  },
  aboutBtn: {
    marginTop: 2
  },
  aboutText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.md
  },
  aboutDetail: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg
  },
  aboutDetailTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4
  },
  aboutDetailDesc: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
