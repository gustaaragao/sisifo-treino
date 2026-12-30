import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { CHANGELOG_ENTRIES } from '../src/core/changelog-data.js';
import {
  CHANGELOG_CATEGORIES,
  countChangelogItems,
  filterChangelogEntries,
  formatChangelogDate,
  isCurrentRelease,
  normalizeVersionTag,
  parseChangelogMarkdown
} from '../src/utils/changelog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VALID_CATEGORIES = new Set(['breaking', 'feat', 'fix', 'improve', 'maintenance']);
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('CHANGELOG_ENTRIES possui integridade estrutural, versões únicas, categorias válidas e zero emojis', () => {
  assert.ok(Array.isArray(CHANGELOG_ENTRIES));
  assert.ok(CHANGELOG_ENTRIES.length >= 10);

  const seenVersions = new Set();

  for (const entry of CHANGELOG_ENTRIES) {
    assert.match(entry.version, /^v\d+\.\d+\.\d+$/);
    assert.ok(!seenVersions.has(entry.version), `Versão duplicada: ${entry.version}`);
    seenVersions.add(entry.version);

    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(entry.previousVersion === null || /^v\d+\.\d+\.\d+$/.test(entry.previousVersion));
    assert.equal(typeof entry.summary, 'string');
    assert.ok(entry.summary.trim().length > 0, `Resumo vazio em ${entry.version}`);
    assert.ok(!EMOJI_RE.test(entry.summary), `Emoji encontrado no resumo de ${entry.version}`);

    assert.ok(Array.isArray(entry.sections) && entry.sections.length > 0);
    for (const section of entry.sections) {
      assert.ok(VALID_CATEGORIES.has(section.category), `Categoria inválida: ${section.category}`);
      assert.ok(Array.isArray(section.items) && section.items.length > 0);
      for (const item of section.items) {
        assert.equal(typeof item.scope, 'string');
        assert.equal(typeof item.text, 'string');
        assert.equal(typeof item.hash, 'string');
        assert.ok(item.text.trim().length > 0, `Item vazio em ${entry.version}`);
        assert.ok(!EMOJI_RE.test(item.text), `Emoji encontrado em ${entry.version}: ${item.text}`);
        assert.ok(!EMOJI_RE.test(item.scope), `Emoji encontrado no escopo de ${entry.version}: ${item.scope}`);
      }
    }
  }

  for (const cat of Object.values(CHANGELOG_CATEGORIES)) {
    assert.ok(!EMOJI_RE.test(cat.label), `Emoji no label de categoria: ${cat.label}`);
    assert.ok(!EMOJI_RE.test(cat.shortLabel), `Emoji no shortLabel de categoria: ${cat.shortLabel}`);
  }
});

test('CHANGELOG_ENTRIES corresponde às versões documentadas em CHANGELOG.md', () => {
  const markdown = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  const mdVersions = Array.from(markdown.matchAll(/^##\s+(v\d+\.\d+\.\d+)\b/gm)).map((m) => m[1]);
  const dataVersions = CHANGELOG_ENTRIES.map((e) => e.version);

  assert.deepEqual(dataVersions, mdVersions);

  const parsed = parseChangelogMarkdown(markdown);
  assert.deepEqual(parsed.map((e) => e.version), mdVersions);
  for (let i = 0; i < CHANGELOG_ENTRIES.length; i++) {
    assert.equal(
      countChangelogItems(CHANGELOG_ENTRIES[i]),
      countChangelogItems(parsed[i]),
      `Contagem divergente em ${CHANGELOG_ENTRIES[i].version}`
    );
  }
});

test('parseChangelogMarkdown interpreta seções, escopos, hashes, breaking e fallback', () => {
  const sample = `# Changelog

## v2.0.0 (2027-01-15)

> Alterações desde \`v1.6.1\`.

### ⚠️ Mudanças incompatíveis
- **storage:** migrar schema para v3 (\`abcdef1\`)

### ✨ Novidades
- novo modo offline (\`1234567\`)

### 🐛 Correções
- **ui:** corrigir alinhamento no iOS (\`89ab0cd\`)

### ⚡ Melhorias e Visual
- **perf:** reduzir tempo de boot

### 🔧 Manutenção e Documentação
- atualizar guia

## v1.9.9 (2027-01-01)

- Release de manutenção.
`;

  const entries = parseChangelogMarkdown(sample);
  assert.equal(entries.length, 2);

  assert.equal(entries[0].version, 'v2.0.0');
  assert.equal(entries[0].date, '2027-01-15');
  assert.equal(entries[0].previousVersion, 'v1.6.1');
  assert.deepEqual(entries[0].sections.map((s) => s.category), ['breaking', 'feat', 'fix', 'improve', 'maintenance']);
  assert.deepEqual(entries[0].sections[0].items[0], {
    scope: 'storage',
    text: 'migrar schema para v3',
    hash: 'abcdef1'
  });
  assert.deepEqual(entries[0].sections[1].items[0], {
    scope: '',
    text: 'novo modo offline',
    hash: '1234567'
  });
  assert.equal(entries[0].sections[3].items[0].hash, '');

  assert.equal(entries[1].version, 'v1.9.9');
  assert.equal(entries[1].previousVersion, null);
  assert.equal(entries[1].sections[0].category, 'maintenance');
  assert.equal(entries[1].sections[0].items[0].text, 'Release de manutenção.');
});

test('normalizeVersionTag e isCurrentRelease tratam prefixo v e sufixos +sha/-dev/-offline', () => {
  assert.equal(normalizeVersionTag('v1.6.1'), '1.6.1');
  assert.equal(normalizeVersionTag('V1.6.1+abc1234'), '1.6.1');
  assert.equal(normalizeVersionTag('1.6.1-offline'), '1.6.1');
  assert.equal(normalizeVersionTag('1.6.1-dev'), '1.6.1');
  assert.equal(normalizeVersionTag('  v1.5.0-beta.1+sha  '), '1.5.0');
  assert.equal(normalizeVersionTag(''), '');

  assert.equal(isCurrentRelease('v1.6.1', '1.6.1'), true);
  assert.equal(isCurrentRelease('v1.6.1', 'v1.6.1+9f8e7d6'), true);
  assert.equal(isCurrentRelease('v1.6.1', '1.6.1-offline'), true);
  assert.equal(isCurrentRelease('v1.6.1', '1.6.1-dev'), true);
  assert.equal(isCurrentRelease('v1.6.1', '1.6.0'), false);
  assert.equal(isCurrentRelease('v1.6.1', '1.0.0-dev'), false);
  assert.equal(isCurrentRelease('', '1.6.1'), false);
});

test('filterChangelogEntries filtra por categoria e busca sem acento (versão, resumo, escopo, texto e hash)', () => {
  // Por categoria
  const fixes = filterChangelogEntries(CHANGELOG_ENTRIES, { category: 'fix' });
  assert.ok(fixes.length >= 3);
  for (const entry of fixes) {
    assert.ok(entry.sections.every((s) => s.category === 'fix'));
  }

  // Busca sem acento no texto
  const noAccent = filterChangelogEntries(CHANGELOG_ENTRIES, { query: 'nao-interativo' });
  assert.equal(noAccent.length, 1);
  assert.equal(noAccent[0].version, 'v1.1.1');

  // Busca por escopo
  const byScope = filterChangelogEntries(CHANGELOG_ENTRIES, { query: 'analytics' });
  assert.equal(byScope.length, 1);
  assert.equal(byScope[0].version, 'v1.5.0');
  assert.equal(countChangelogItems(byScope[0]), 2);

  // Busca por versão
  const byVersion = filterChangelogEntries(CHANGELOG_ENTRIES, { query: 'v1.6.0' });
  assert.equal(byVersion.length, 1);
  assert.equal(byVersion[0].version, 'v1.6.0');

  // Busca por hash
  const byHash = filterChangelogEntries(CHANGELOG_ENTRIES, { query: '541a92b' });
  assert.equal(byHash.length, 1);
  assert.equal(byHash[0].version, 'v1.6.0');
  assert.equal(countChangelogItems(byHash[0]), 1);

  // Busca sem acento no resumo
  const bySummary = filterChangelogEntries(CHANGELOG_ENTRIES, { query: 'estabilizacao' });
  assert.equal(bySummary.length, 1);
  assert.equal(bySummary[0].version, 'v1.6.1');

  // Categoria + versão incompatível retorna vazio
  const mismatch = filterChangelogEntries(CHANGELOG_ENTRIES, { category: 'feat', query: 'v1.6.1' });
  assert.equal(mismatch.length, 0);

  // Sem mutação no original
  const originalV150Count = countChangelogItems(CHANGELOG_ENTRIES.find((e) => e.version === 'v1.5.0'));
  assert.equal(originalV150Count, 10);
});

test('countChangelogItems e formatChangelogDate lidam com casos válidos e vazios', () => {
  assert.equal(countChangelogItems(null), 0);
  assert.equal(countChangelogItems({ sections: [] }), 0);
  assert.equal(countChangelogItems(CHANGELOG_ENTRIES[0]), 2);
  assert.equal(formatChangelogDate('2026-12-30'), '30/12/2026');
  assert.equal(formatChangelogDate(''), '—');
});
