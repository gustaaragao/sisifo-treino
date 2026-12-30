import assert from 'node:assert/strict';
import test from 'node:test';

import {
  bumpSemver,
  computeAndroidVersionCode,
  determineBumpType,
  formatReleaseNotes,
  parseCommitEntry,
  parseSemver
} from '../scripts/release-notes.mjs';

test('parseSemver, bumpSemver e computeAndroidVersionCode seguem SemVer monotônico', () => {
  assert.deepEqual(parseSemver('v1.2.3+abc123'), { major: 1, minor: 2, patch: 3 });
  assert.equal(bumpSemver('1.0.0', 'patch'), '1.0.1');
  assert.equal(bumpSemver('1.0.5', 'minor'), '1.1.0');
  assert.equal(bumpSemver('1.4.2', 'major'), '2.0.0');

  assert.equal(computeAndroidVersionCode('1.0.0'), 10000);
  assert.equal(computeAndroidVersionCode('1.1.0'), 10100);
  assert.equal(computeAndroidVersionCode('1.2.3'), 10203);
  assert.ok(computeAndroidVersionCode('1.2.0') > computeAndroidVersionCode('1.1.9'));
  assert.ok(computeAndroidVersionCode('2.0.0') > computeAndroidVersionCode('1.99.99'));
});

test('determineBumpType respeita Conventional Commits e ignora commits de release', () => {
  const onlyChore = [
    parseCommitEntry({ hash: '1111111', subject: 'chore(release): v1.1.0 [skip ci]', body: '' }),
    parseCommitEntry({ hash: '2222222', subject: 'docs: atualizar README', body: '' })
  ];
  assert.equal(determineBumpType(onlyChore), 'none');

  const withFix = [
    parseCommitEntry({ hash: '3333333', subject: 'fix(pwa): corrigir atualização 1-clique', body: '' })
  ];
  assert.equal(determineBumpType(withFix), 'patch');

  const withFeat = [
    parseCommitEntry({ hash: '4444444', subject: 'fix: ajuste leve', body: '' }),
    parseCommitEntry({ hash: '5555555', subject: 'feat: adicionar mapa muscular SVG', body: '' })
  ];
  assert.equal(determineBumpType(withFeat), 'minor');

  const withBreaking = [
    parseCommitEntry({ hash: '6666666', subject: 'feat!: novo formato de dados v2', body: '' })
  ];
  assert.equal(determineBumpType(withBreaking), 'major');
});

test('formatReleaseNotes agrupa mudanças por categoria e omite commits chore(release)', () => {
  const commits = [
    parseCommitEntry({ hash: 'aaaaaaa', subject: 'chore(release): v1.1.0', body: '' }),
    parseCommitEntry({ hash: 'bbbbbbb', subject: 'feat(catalogo): adicionar 82 exercícios', body: '' }),
    parseCommitEntry({ hash: 'ccccccc', subject: 'fix: corrigir precache do SW', body: '' }),
    parseCommitEntry({ hash: 'ddddddd', subject: 'docs: atualizar guia de deploy', body: '' })
  ];

  const md = formatReleaseNotes({
    version: '1.1.0',
    previousTag: 'v1.0.0',
    commits,
    dateISO: '2026-12-30T00:00:00.000Z'
  });

  assert.ok(md.includes('## v1.1.0 (2026-12-30)'));
  assert.ok(md.includes('### ✨ Novidades'));
  assert.ok(md.includes('**catalogo:** adicionar 82 exercícios (`bbbbbbb`)'));
  assert.ok(md.includes('### 🐛 Correções'));
  assert.ok(md.includes('corrigir precache do SW (`ccccccc`)'));
  assert.ok(!md.includes('aaaaaaa'));
});
