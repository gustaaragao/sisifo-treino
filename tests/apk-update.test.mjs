import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyPWAUpdate,
  checkForPWAUpdates,
  getPWAState,
  handleNativeUpdateEvent
} from '../src/utils/pwa.js';

test('ponte nativa de atualização do APK atualiza estado em checagem, download e instalação', async () => {
  const prevWindow = globalThis.window;
  const calls = [];

  globalThis.window = {
    dispatchEvent: () => {},
    SisifoAndroid: {
      isNativeApk: () => true,
      getVersionName: () => '1.5.1',
      checkAppUpdate: (silent) => {
        calls.push({ op: 'check', silent });
        setTimeout(() => {
          handleNativeUpdateEvent({
            type: 'update-available',
            silent,
            remoteVersion: '1.6.0',
            downloadUrl: 'https://github.com/gustaaragao/sisifo-treino/releases/download/v1.6.0/sisifo-treino.apk',
            message: 'Nova versão v1.6.0 disponível.'
          });
        }, 5);
        return true;
      },
      downloadAndInstallUpdate: (url, ver) => {
        calls.push({ op: 'download', url, ver });
        handleNativeUpdateEvent({ type: 'downloading', progress: 48, remoteVersion: ver });
        handleNativeUpdateEvent({ type: 'installing', progress: 100, remoteVersion: ver });
        return true;
      }
    }
  };

  try {
    const res = await checkForPWAUpdates({ silent: false });
    assert.equal(res.status, 'update-available');
    assert.equal(res.version, '1.6.0');

    const afterCheck = getPWAState();
    assert.equal(afterCheck.updateAvailable, true);
    assert.equal(afterCheck.updatePhase, 'ready');
    assert.equal(afterCheck.remoteVersion, '1.6.0');

    const ok = await applyPWAUpdate();
    assert.equal(ok, true);
    assert.equal(calls.some((c) => c.op === 'download' && c.ver === '1.6.0'), true);
    assert.equal(getPWAState().updatePhase, 'applying');

    const busyRes = await checkForPWAUpdates({ silent: false });
    assert.equal(busyRes.status, 'busy');

    handleNativeUpdateEvent({
      type: 'permission-required',
      message: 'Permita instalar apps desconhecidos.'
    });
    assert.equal(getPWAState().updatePhase, 'ready');

    handleNativeUpdateEvent({ type: 'up-to-date', silent: false, message: 'Já atualizado.' });
    assert.equal(getPWAState().updateAvailable, false);
    assert.equal(getPWAState().updatePhase, 'up-to-date');
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
