import { CHANGELOG_ENTRIES } from '../core/changelog-data.js';
import { TABS } from '../core/constants.js';
import { store } from '../core/store.js';
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_CATEGORY_ORDER,
  countChangelogItems,
  filterChangelogEntries,
  formatChangelogDate,
  isCurrentRelease,
  normalizeVersionTag
} from '../utils/changelog.js';
import { esc } from '../utils/format.js';
import { getPWAState, subscribePWA } from '../utils/pwa.js';

function formatInstalledVersion(rawVersion) {
  const clean = normalizeVersionTag(rawVersion);
  return clean ? `v${clean}` : String(rawVersion || '—');
}

function getAvailableFilterCategories(entries) {
  const present = new Set();
  for (const entry of entries) {
    for (const section of entry.sections || []) {
      if (section?.items?.length) present.add(section.category);
    }
  }

  const ordered = CHANGELOG_CATEGORY_ORDER.filter((cat) => {
    if (cat === 'breaking') return present.has('breaking');
    return true;
  });

  return [
    { id: 'all', label: 'Todas' },
    ...ordered.map((cat) => ({
      id: cat,
      label: CHANGELOG_CATEGORIES[cat]?.label || cat
    }))
  ];
}

function renderEntryCard(entry, { index, installedVersion, forceOpen }) {
  const isCurrent = isCurrentRelease(entry.version, installedVersion);
  const itemCount = countChangelogItems(entry);
  const changeLabel = itemCount === 1 ? '1 mudança' : `${itemCount} mudanças`;
  const isOpen = forceOpen || index < 2;

  const sortedSections = [...(entry.sections || [])].sort((a, b) => {
    const orderA = CHANGELOG_CATEGORIES[a.category]?.order ?? 99;
    const orderB = CHANGELOG_CATEGORIES[b.category]?.order ?? 99;
    return orderA - orderB;
  });

  return `
    <details class="changelog-entry${isCurrent ? ' changelog-entry--current' : ''}" data-version="${esc(entry.version)}" ${isOpen ? 'open' : ''}>
      <summary class="changelog-entry-summary">
        <div class="changelog-entry-top">
          <div class="changelog-version-group">
            <span class="changelog-version tabular">${esc(entry.version)}</span>
            ${isCurrent ? '<span class="badge badge-primary">Versão atual</span>' : ''}
          </div>
          <span class="changelog-date tabular">${esc(formatChangelogDate(entry.date))}</span>
        </div>
        ${entry.summary ? `<p class="changelog-summary">${esc(entry.summary)}</p>` : ''}
        <div class="changelog-entry-meta">
          ${entry.previousVersion ? `<span>Desde ${esc(entry.previousVersion)}</span>` : '<span>Release inicial</span>'}
          <span aria-hidden="true">·</span>
          <span class="tabular">${esc(changeLabel)}</span>
        </div>
      </summary>
      <div class="changelog-entry-body">
        ${sortedSections.map((section) => {
          const catMeta = CHANGELOG_CATEGORIES[section.category] || CHANGELOG_CATEGORIES.maintenance;
          return `
            <div class="changelog-section">
              <div class="changelog-section-head">
                <span class="changelog-cat-badge changelog-cat-badge--${esc(section.category)}">${esc(catMeta.label)}</span>
                <span class="text-xs text-muted tabular">${section.items.length}</span>
              </div>
              <ul class="changelog-item-list">
                ${section.items.map((item) => `
                  <li class="changelog-item">
                    <span class="changelog-item-text">
                      ${item.scope ? `<strong class="changelog-scope">${esc(item.scope)}:</strong> ` : ''}${esc(item.text)}
                    </span>
                    ${item.hash ? `<code class="changelog-hash tabular">${esc(item.hash)}</code>` : ''}
                  </li>
                `).join('')}
              </ul>
            </div>
          `;
        }).join('')}
      </div>
    </details>
  `;
}

export function mountChangelogView(container) {
  let installedVersion = getPWAState().version;
  let allExpanded = false;
  let destroyed = false;

  const totalReleases = CHANGELOG_ENTRIES.length;
  const categories = getAvailableFilterCategories(CHANGELOG_ENTRIES);
  const currentCategory = categories.some((c) => c.id === store.ui.changelogCategory)
    ? store.ui.changelogCategory
    : 'all';
  store.ui.changelogCategory = currentCategory;

  const renderSubtitleText = (version) =>
    `Instalada: ${formatInstalledVersion(version)} · ${totalReleases} ${totalReleases === 1 ? 'release' : 'releases'}`;

  container.innerHTML = `
    <header class="page-header changelog-header">
      <div class="changelog-header-lead">
        <button type="button" class="btn-icon" data-cl-action="back" aria-label="Voltar"><span aria-hidden="true">←</span></button>
        <div class="changelog-header-text">
          <h1 class="page-title">Histórico de Atualizações</h1>
          <p class="page-subtitle tabular" id="changelog-subtitle">${esc(renderSubtitleText(installedVersion))}</p>
        </div>
      </div>
    </header>

    <section class="changelog-controls" aria-label="Filtros do histórico de atualizações">
      <div class="field" style="margin-bottom:10px;">
        <label for="changelog-search-input" class="sr-only">Buscar no histórico de atualizações</label>
        <input
          id="changelog-search-input"
          type="search"
          class="input"
          placeholder="Buscar versão, recurso, escopo ou hash..."
          value="${esc(store.ui.changelogSearch || '')}"
          autocomplete="off"
        />
      </div>

      <div class="filter-chips-row" role="group" aria-label="Filtrar por categoria">
        ${categories.map((cat) => `
          <button
            type="button"
            class="filter-chip${cat.id === currentCategory ? ' active' : ''}"
            data-cl-action="filter-category"
            data-category="${esc(cat.id)}"
            aria-pressed="${cat.id === currentCategory}"
          >${esc(cat.label)}</button>
        `).join('')}
      </div>

      <div class="changelog-toolbar">
        <span class="text-xs text-muted tabular" id="changelog-result-count" role="status" aria-live="polite"></span>
        <button type="button" class="btn btn-ghost btn-sm" id="changelog-toggle-all" data-cl-action="toggle-all">
          Expandir todas
        </button>
      </div>
    </section>

    <div id="changelog-list" class="changelog-list"></div>
  `;

  const subtitleEl = container.querySelector('#changelog-subtitle');
  const searchInput = container.querySelector('#changelog-search-input');
  const listEl = container.querySelector('#changelog-list');
  const countEl = container.querySelector('#changelog-result-count');
  const toggleAllBtn = container.querySelector('#changelog-toggle-all');

  const syncChipStates = () => {
    const activeCat = store.ui.changelogCategory || 'all';
    container.querySelectorAll('.filter-chip[data-cl-action="filter-category"]').forEach((chip) => {
      const isActive = chip.dataset.category === activeCat;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-pressed', String(isActive));
    });
  };

  const syncToggleButton = () => {
    if (!toggleAllBtn) return;
    toggleAllBtn.textContent = allExpanded ? 'Recolher antigas' : 'Expandir todas';
  };

  const updateListOnly = () => {
    if (!listEl) return;
    const category = store.ui.changelogCategory || 'all';
    const query = store.ui.changelogSearch || '';
    const hasActiveFilter = category !== 'all' || query.trim().length > 0;
    const filtered = filterChangelogEntries(CHANGELOG_ENTRIES, { category, query });
    const totalItems = filtered.reduce((sum, entry) => sum + countChangelogItems(entry), 0);

    if (countEl) {
      countEl.textContent = filtered.length === 0
        ? 'Nenhuma release encontrada'
        : `${filtered.length} ${filtered.length === 1 ? 'release' : 'releases'} · ${totalItems} ${totalItems === 1 ? 'mudança' : 'mudanças'}`;
    }

    if (toggleAllBtn) {
      toggleAllBtn.disabled = filtered.length <= 2 || hasActiveFilter;
    }
    syncToggleButton();

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="card changelog-empty">
          <div class="changelog-empty-title">Nenhuma atualização encontrada</div>
          <p class="text-sm text-muted" style="margin:4px 0 14px;">
            Tente outro termo de busca ou remova o filtro de categoria.
          </p>
          <button type="button" class="btn btn-secondary btn-sm" data-cl-action="clear-filters">
            Limpar filtros
          </button>
        </div>
      `;
      return;
    }

    const forceOpen = hasActiveFilter || allExpanded;
    listEl.innerHTML = filtered
      .map((entry, index) => renderEntryCard(entry, { index, installedVersion, forceOpen }))
      .join('');
  };

  const onInput = (e) => {
    if (e.target.id !== 'changelog-search-input') return;
    store.ui.changelogSearch = e.target.value;
    updateListOnly();
  };

  const onClick = (e) => {
    const btn = e.target.closest('[data-cl-action]');
    if (!btn) return;
    const action = btn.dataset.clAction;

    if (action === 'back') {
      const targetTab = store.ui.previousTab && store.ui.previousTab !== TABS.CHANGELOG
        ? store.ui.previousTab
        : TABS.SETTINGS;
      store.setUI({ tab: targetTab });
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (action === 'filter-category') {
      store.ui.changelogCategory = btn.dataset.category || 'all';
      syncChipStates();
      updateListOnly();
    } else if (action === 'toggle-all') {
      allExpanded = !allExpanded;
      const detailsList = listEl?.querySelectorAll('details.changelog-entry') || [];
      detailsList.forEach((el, idx) => {
        el.open = allExpanded || idx < 2;
      });
      syncToggleButton();
    } else if (action === 'clear-filters') {
      store.ui.changelogCategory = 'all';
      store.ui.changelogSearch = '';
      allExpanded = false;
      if (searchInput) searchInput.value = '';
      syncChipStates();
      updateListOnly();
      searchInput?.focus();
    }
  };

  const unsubscribePwa = subscribePWA((nextPwa) => {
    if (destroyed) return;
    const nextVer = nextPwa?.version;
    if (nextVer && nextVer !== installedVersion) {
      installedVersion = nextVer;
      if (subtitleEl) subtitleEl.textContent = renderSubtitleText(installedVersion);
      updateListOnly();
    }
  });

  updateListOnly();

  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);

  return () => {
    destroyed = true;
    unsubscribePwa();
    container.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}
