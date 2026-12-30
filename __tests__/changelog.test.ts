import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { CHANGELOG_ENTRIES } from '@/core/changelog-data';
import {
  countChangelogItems,
  filterChangelogEntries,
  formatChangelogDate,
  isCurrentRelease,
  normalizeVersionTag,
  parseChangelogMarkdown
} from '@/utils/changelog';

const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('CHANGELOG_ENTRIES possui todas as versões de CHANGELOG.md e zero emojis', () => {
  const md = fs.readFileSync(path.resolve(__dirname, '..', 'CHANGELOG.md'), 'utf8');
  const mdVersions = Array.from(md.matchAll(/^##\s+(v\d+\.\d+\.\d+)\b/gm)).map((m) => m[1]);
  expect(CHANGELOG_ENTRIES.map((e) => e.version)).toEqual(mdVersions);

  for (const entry of CHANGELOG_ENTRIES) {
    expect(EMOJI_RE.test(entry.summary)).toBe(false);
    for (const s of entry.sections) {
      for (const item of s.items) {
        expect(EMOJI_RE.test(item.text)).toBe(false);
      }
    }
  }
});

test('normalizeVersionTag, isCurrentRelease, filtros e parser funcionam corretamente', () => {
  expect(normalizeVersionTag('V2.0.0+abc123')).toBe('2.0.0');
  expect(isCurrentRelease('v1.7.0', '1.7.0+sha')).toBe(true);
  expect(isCurrentRelease('v1.7.0', '2.0.0')).toBe(false);
  expect(formatChangelogDate('2026-12-30')).toBe('30/12/2026');

  const fixes = filterChangelogEntries(CHANGELOG_ENTRIES, { category: 'fix' });
  expect(fixes.length).toBeGreaterThanOrEqual(4);
  expect(countChangelogItems(CHANGELOG_ENTRIES.find((e) => e.version === 'v1.6.1'))).toBe(2);

  const parsed = parseChangelogMarkdown('## v2.0.0 (2026-12-30)\n### Novidades\n- **rn:** migração (`1234567`)');
  expect(parsed[0].version).toBe('v2.0.0');
  expect(parsed[0].sections[0].items[0]).toEqual({ scope: 'rn', text: 'migração', hash: '1234567' });
});

test('applyReleaseVersionFiles gera src/core/changelog-data.ts tipado e sem emojis', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sisifo-rn-cl-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ version: '1.7.0' }, null, 2));
    fs.writeFileSync(path.join(tmpDir, 'CHANGELOG.md'), '# Changelog\n\n## v1.7.0 (2026-12-30)\n\n### Novidades\n- item antigo (`1111111`)\n');
    const dataDir = path.join(tmpDir, 'src', 'core');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'changelog-data.ts'), "export const CHANGELOG_ENTRIES = [{ version: 'v1.7.0', summary: 'Resumo v1.7.0.' }];\n");

    const scriptUrl = path.resolve(__dirname, '..', 'scripts', 'release-notes.mjs');
    execFileSync('node', [
      '--input-type=module',
      '-e',
      `import { applyReleaseVersionFiles } from ${JSON.stringify(scriptUrl)};
      applyReleaseVersionFiles({
        nextVersion: '2.0.0',
        notes: '## v2.0.0 (2026-12-30)\\n\\n> Alterações desde \`v1.7.0\`.\\n\\n### Mudanças incompatíveis\\n- **rn:** migração para React Native (\`abcdef1\`)\\n'
      }, ${JSON.stringify(tmpDir)});`
    ]);

    const generated = fs.readFileSync(path.join(dataDir, 'changelog-data.ts'), 'utf8');
    expect(generated).toContain("import type { ChangelogEntry } from '../types/models';");
    expect(generated).toContain("version: 'v2.0.0'");
    expect(generated).toContain("summary: 'Resumo v1.7.0.'");
    expect(EMOJI_RE.test(generated)).toBe(false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
