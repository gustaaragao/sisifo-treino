import { APP_NAME } from '../core/constants.js';
import { toDateInputValue } from '../utils/format.js';

export function exportBackupJSON(state) {
  const payload = {
    app: APP_NAME,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sisifo-treino-backup-${toDateInputValue(new Date().toISOString())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJSON(rawText) {
  const parsed = JSON.parse(String(rawText || ''));
  const candidate = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || !Array.isArray(candidate.plans) || candidate.plans.length === 0) {
    throw new Error('Arquivo JSON inválido ou incompatível.');
  }
  return candidate;
}
