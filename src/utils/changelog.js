export const CHANGELOG_CATEGORY_ORDER = Object.freeze([
  'breaking',
  'feat',
  'fix',
  'improve',
  'maintenance'
]);

export const CHANGELOG_CATEGORIES = Object.freeze({
  breaking: { id: 'breaking', label: 'Incompatíveis', shortLabel: 'Incompatível', order: 0 },
  feat: { id: 'feat', label: 'Novidades', shortLabel: 'Novidade', order: 1 },
  fix: { id: 'fix', label: 'Correções', shortLabel: 'Correção', order: 2 },
  improve: { id: 'improve', label: 'Melhorias', shortLabel: 'Melhoria', order: 3 },
  maintenance: { id: 'maintenance', label: 'Manutenção', shortLabel: 'Manutenção', order: 4 }
});

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeVersionTag(version) {
  const raw = String(version || '').trim().replace(/^v/i, '');
  if (!raw) return '';
  return raw.split(/[+-]/)[0].trim();
}

export function isCurrentRelease(entryVersion, installedVersion) {
  const entry = normalizeVersionTag(entryVersion);
  const installed = normalizeVersionTag(installedVersion);
  return Boolean(entry && installed && entry === installed);
}

export function formatChangelogDate(dateStr) {
  const raw = String(dateStr || '').trim();
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return raw || '—';
}

export function countChangelogItems(entry) {
  if (!entry || !Array.isArray(entry.sections)) return 0;
  return entry.sections.reduce(
    (total, section) => total + (Array.isArray(section?.items) ? section.items.length : 0),
    0
  );
}

export function filterChangelogEntries(entries, { category = 'all', query = '' } = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const activeCategory = category && category !== 'all' ? String(category) : 'all';
  const q = normalizeText(query);

  const result = [];

  for (const entry of list) {
    if (!entry || !Array.isArray(entry.sections)) continue;

    const categorySections = entry.sections.filter((section) => {
      if (!section || !Array.isArray(section.items) || !section.items.length) return false;
      return activeCategory === 'all' || section.category === activeCategory;
    });

    if (!categorySections.length) continue;

    if (!q) {
      result.push({
        ...entry,
        sections: categorySections.map((section) => ({
          ...section,
          items: [...section.items]
        }))
      });
      continue;
    }

    const entryHaystack = normalizeText([
      entry.version,
      normalizeVersionTag(entry.version),
      entry.date,
      formatChangelogDate(entry.date),
      entry.summary
    ].filter(Boolean).join(' '));

    if (entryHaystack.includes(q)) {
      result.push({
        ...entry,
        sections: categorySections.map((section) => ({
          ...section,
          items: [...section.items]
        }))
      });
      continue;
    }

    const matchedSections = [];
    for (const section of categorySections) {
      const catMeta = CHANGELOG_CATEGORIES[section.category];
      const catText = catMeta ? `${catMeta.label} ${catMeta.shortLabel}` : '';

      const matchedItems = section.items.filter((item) => {
        const itemHaystack = normalizeText([
          catText,
          item?.scope,
          item?.text,
          item?.hash
        ].filter(Boolean).join(' '));
        return itemHaystack.includes(q);
      });

      if (matchedItems.length) {
        matchedSections.push({
          ...section,
          items: matchedItems
        });
      }
    }

    if (matchedSections.length) {
      result.push({
        ...entry,
        sections: matchedSections
      });
    }
  }

  return result;
}

function mapHeadingToCategory(heading) {
  const normalized = normalizeText(heading);
  if (normalized.includes('incompat') || normalized.includes('breaking')) return 'breaking';
  if (normalized.includes('novidade') || normalized.includes('feat')) return 'feat';
  if (normalized.includes('correc') || normalized.includes('fix')) return 'fix';
  if (normalized.includes('melhoria') || normalized.includes('visual') || normalized.includes('improve')) return 'improve';
  return 'maintenance';
}

function parseBulletLine(rawLine) {
  const body = rawLine.replace(/^-\s+/, '').trim();
  if (!body) return null;

  let text = body;
  let hash = '';
  const hashMatch = text.match(/\s*\(`([0-9a-fA-F]{4,40})`\)\s*$/);
  if (hashMatch) {
    hash = hashMatch[1];
    text = text.slice(0, hashMatch.index).trim();
  }

  let scope = '';
  const scopeMatch = text.match(/^\*\*([^*:]+):\*\*\s*(.+)$/);
  if (scopeMatch) {
    scope = scopeMatch[1].trim();
    text = scopeMatch[2].trim();
  }

  return { scope, text, hash };
}

export function parseChangelogMarkdown(markdown) {
  const text = String(markdown || '');
  if (!text.trim()) return [];

  const lines = text.split(/\r?\n/);
  const entries = [];
  let currentEntry = null;
  let currentSection = null;

  const ensureSection = (category) => {
    if (!currentEntry) return null;
    if (!currentSection || currentSection.category !== category) {
      const existing = currentEntry.sections.find((s) => s.category === category);
      if (existing) {
        currentSection = existing;
      } else {
        currentSection = { category, items: [] };
        currentEntry.sections.push(currentSection);
      }
    }
    return currentSection;
  };

  const finalizeEntry = () => {
    if (!currentEntry) return;
    currentEntry.sections = currentEntry.sections.filter((s) => s.items.length > 0);
    if (!currentEntry.summary) {
      const firstItem = currentEntry.sections[0]?.items[0];
      currentEntry.summary = firstItem?.text || 'Release de manutenção.';
    }
    entries.push(currentEntry);
    currentEntry = null;
    currentSection = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const releaseMatch = line.match(/^##\s+(v?\d+\.\d+\.\d+(?:[+-][0-9A-Za-z.-]+)?)(?:\s+\((\d{4}-\d{2}-\d{2})\))?\s*$/i);
    if (releaseMatch) {
      finalizeEntry();
      const rawVer = releaseMatch[1];
      const version = /^v/i.test(rawVer) ? rawVer.replace(/^V/, 'v') : `v${rawVer}`;
      currentEntry = {
        version,
        date: releaseMatch[2] || '',
        previousVersion: null,
        summary: '',
        sections: []
      };
      currentSection = null;
      continue;
    }

    if (!currentEntry) continue;

    const prevMatch = line.match(/^>\s*Alteraç(?:ões|oes)\s+desde\s+`([^`]+)`\.?$/i);
    if (prevMatch) {
      currentEntry.previousVersion = prevMatch[1].trim();
      continue;
    }

    const sectionMatch = line.match(/^###\s+(.+)$/);
    if (sectionMatch) {
      const category = mapHeadingToCategory(sectionMatch[1]);
      ensureSection(category);
      continue;
    }

    if (line.startsWith('- ')) {
      const item = parseBulletLine(line);
      if (item) {
        const target = currentSection || ensureSection('maintenance');
        target.items.push(item);
      }
    }
  }

  finalizeEntry();
  return entries;
}
