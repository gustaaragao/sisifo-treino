import {
  __resetAppUpdaterForTests,
  getAppUpdateState,
  handleNativeUpdateEvent
} from '@/services/app-updater';

beforeEach(() => {
  __resetAppUpdaterForTests({ supported: true, currentVersion: '2.0.0', currentVersionCode: 20000 });
});

test('handleNativeUpdateEvent processa atualização disponível, download e instalação', () => {
  handleNativeUpdateEvent({
    type: 'update-available',
    remoteVersion: '2.1.0',
    downloadUrl: 'https://github.com/gustaaragao/sisifo-treino/releases/download/v2.1.0/sisifo-treino.apk',
    sizeBytes: 12000000
  });
  expect(getAppUpdateState().updateAvailable).toBe(true);
  expect(getAppUpdateState().updatePhase).toBe('ready');
  expect(getAppUpdateState().remoteVersion).toBe('2.1.0');

  handleNativeUpdateEvent({ type: 'downloading', progress: 48, message: 'Baixando APK (48%)...' });
  expect(getAppUpdateState().updatePhase).toBe('downloading');
  expect(getAppUpdateState().downloadProgress).toBe(48);

  handleNativeUpdateEvent({ type: 'installing', message: 'Abrindo instalador...' });
  expect(getAppUpdateState().updatePhase).toBe('applying');

  handleNativeUpdateEvent({ type: 'up-to-date', silent: false });
  expect(getAppUpdateState().updateAvailable).toBe(false);
  expect(getAppUpdateState().updatePhase).toBe('up-to-date');
});
