import type { ChangelogCategory, ChangelogEntry, ChangelogItem, ChangelogSection } from '@/types/models';

export interface ChangelogCategoryMeta {
  readonly id: ChangelogCategory;
  readonly label: string;
  readonly shortLabel: string;
}

export const CHANGELOG_CATEGORIES: Readonly<Record<ChangelogCategory, ChangelogCategoryMeta>> = Object.freeze({
  breaking: {
    id: 'breaking',
    label: 'Mudanças incompatíveis',
    shortLabel: 'Incompatíveis'
  },
  feat: {
    id: 'feat',
    label: 'Novidades',
    shortLabel: 'Novidades'
  },
  fix: {
    id: 'fix',
    label: 'Correções',
    shortLabel: 'Correções'
  },
  improve: {
    id: 'improve',
    label: 'Melhorias e visual',
    shortLabel: 'Melhorias'
  },
  maintenance: {
    id: 'maintenance',
    label: 'Manutenção e documentação',
    shortLabel: 'Manutenção'
  }
});

export const CHANGELOG_CATEGORY_ORDER: readonly ChangelogCategory[] = Object.freeze([
  'breaking',
  'feat',
  'fix',
  'improve',
  'maintenance'
]);

function normalizeSearchText(value: string | null | undefined): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeVersionTag(version: string | null | undefined): string {
  const raw = String(version || '').trim().replace(/^v/i, '');
  if (!raw) return '';
  const withoutMeta = raw.split('+')[0];
  const semverMatch = withoutMeta.match(/^(\d+\.\d+\.\d+)/);
  if (semverMatch) return semverMatch[1];
  return withoutMeta.replace(/-.*$/, '').trim();
}

export function isCurrentRelease(entryVersion: string | null | undefined, installedVersion: string | null | undefined): boolean {
  const entryNorm = normalizeVersionTag(entryVersion);
  const installedNorm = normalizeVersionTag(installedVersion);
  if (!entryNorm || !installedNorm) return false;
  return entryNorm === installedNorm;
}

export function formatChangelogDate(dateIso: string | null | undefined): string {
  const raw = String(dateIso || '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw || '—';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function countChangelogItems(entry: Partial<ChangelogEntry> | null | undefined): number {
  if (!entry || !Array.isArray(entry.sections)) return 0;
  return entry.sections.reduce(
    (total, section) => total + (Array.isArray(section.items) ? section.items.length : 0),
    0
  );
}

export function filterChangelogEntries(
  entries: readonly ChangelogEntry[],
  { category = 'all', query = '' }: { category?: 'all' | ChangelogCategory; query?: string } = {}
): ChangelogEntry[] {
  if (!Array.isArray(entries)) return [];
  const activeCategory = category || 'all';
  const normalizedQuery = normalizeSearchText(query);

  const result: ChangelogEntry[] = [];

  for (const entry of entries) {
    const sections: ChangelogSection[] = Array.isArray(entry.sections) ? entry.sections : [];
    const byCategory = activeCategory === 'all'
      ? sections
      : sections.filter((section) => section.category === activeCategory);

    if (!byCategory.length) continue;

    if (!normalizedQuery) {
      result.push({ ...entry, sections: byCategory });
      continue;
    }

    const entryHaystack = normalizeSearchText([
      entry.version,
      normalizeVersionTag(entry.version),
      entry.summary,
      entry.date,
      formatChangelogDate(entry.date)
    ].join(' '));

    if (entryHaystack.includes(normalizedQuery)) {
      result.push({ ...entry, sections: byCategory });
      continue;
    }

    const matchedSections: ChangelogSection[] = [];
    for (const section of byCategory) {
      const catMeta = CHANGELOG_CATEGORIES[section.category];
      const catHaystack = normalizeSearchText(`${catMeta?.label || ''} ${catMeta?.shortLabel || ''}`);
      const items = (section.items || []).filter((item) => {
        const itemHaystack = normalizeSearchText([
          item.scope,
          item.text,
          item.hash,
          catHaystack
        ].join(' '));
        return itemHaystack.includes(normalizedQuery);
      });
      if (items.length > 0) {
        matchedSections.push({ ...section, items });
      }
    }

    if (matchedSections.length > 0) {
      result.push({ ...entry, sections: matchedSections });
    }
  }

  return result;
}

function detectSectionCategory(heading: string): ChangelogCategory {
  const norm = normalizeSearchText(heading);
  if (norm.includes('incompativ')) return 'breaking';
  if (norm.includes('novidade')) return 'feat';
  if (norm.includes('correc')) return 'fix';
  if (norm.includes('melhoria') || norm.includes('visual')) return 'improve';
  return 'maintenance';
}

function parseBulletLine(line: string): ChangelogItem | null {
  const trimmed = line.replace(/^-\s+/, '').trim();
  if (!trimmed) return null;

  let hash = '';
  let rest = trimmed;
  const hashMatch = rest.match(/\s*\(`([0-9a-f]{7,40})`\)\s*$/i);
  if (hashMatch) {
    hash = hashMatch[1];
    rest = rest.slice(0, hashMatch.index).trim();
  }

  let scope = '';
  let text = rest;
  const scopeMatch = rest.match(/^\*\*([^*]+?):\*\*\s*(.+)$/);
  if (scopeMatch) {
    scope = scopeMatch[1].trim();
    text = scopeMatch[2].trim();
  }

  return { scope, text, hash };
}

export function parseChangelogMarkdown(markdown: string): ChangelogEntry[] {
  const lines = String(markdown || '').split(/\r?\n/);
  const entries: ChangelogEntry[] = [];
  let currentEntry: ChangelogEntry | null = null;
  let currentSection: ChangelogSection | null = null;

  const flushSection = () => {
    if (currentEntry && currentSection && currentSection.items.length > 0) {
      currentEntry.sections.push(currentSection);
    }
    currentSection = null;
  };

  const flushEntry = () => {
    flushSection();
    if (currentEntry) {
      entries.push(currentEntry);
    }
    currentEntry = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    const releaseMatch = line.match(/^##\s+(v?\d+\.\d+\.\d+)(?:\s+\((\d{4}-\d{2}-\d{2})\))?/i);
    if (releaseMatch) {
      flushEntry();
      const rawVer = releaseMatch[1];
      const version = /^v/i.test(rawVer) ? rawVer.replace(/^V/, 'v') : `v${rawVer}`;
      currentEntry = {
        version,
        date: releaseMatch[2] || '',
        previousVersion: null,
        summary: '',
        sections: []
      };
      continue;
    }

    if (!currentEntry) continue;

    const prevMatch = line.match(/^>\s*Altera[cç][oõ]es\s+desde\s+`(v?\d+\.\d+\.\d+)`/i);
    if (prevMatch) {
      currentEntry.previousVersion = /^v/i.test(prevMatch[1])
        ? prevMatch[1].replace(/^V/, 'v')
        : `v${prevMatch[1]}`;
      continue;
    }

    const sectionMatch = line.match(/^###\s+(.+)$/);
    if (sectionMatch) {
      flushSection();
      currentSection = {
        category: detectSectionCategory(sectionMatch[1]),
        items: []
      };
      continue;
    }

    if (line.startsWith('- ')) {
      const item = parseBulletLine(line);
      if (!item) continue;
      if (!currentSection) {
        currentSection = { category: 'maintenance', items: [] };
      }
      currentSection.items.push(item);
    }
  }

  flushEntry();
  return entries;
}
