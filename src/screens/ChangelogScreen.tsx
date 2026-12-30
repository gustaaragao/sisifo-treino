import React, { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Badge, Button, Card } from '@/components/ui';
import { CHANGELOG_ENTRIES } from '@/core/changelog-data';
import { store, useAppStore } from '@/core/store';
import { useAppUpdater } from '@/services/app-updater';
import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { ChangelogCategory, ChangelogEntry } from '@/types/models';
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_CATEGORY_ORDER,
  countChangelogItems,
  filterChangelogEntries,
  formatChangelogDate,
  isCurrentRelease,
  normalizeVersionTag
} from '@/utils/changelog';

interface ChangelogScreenProps {
  navigation?: { goBack: () => void };
  onBack?: () => void;
}

function formatInstalledVersion(rawVersion: string): string {
  const clean = normalizeVersionTag(rawVersion);
  return clean ? `v${clean}` : rawVersion || '—';
}

function getAvailableFilterCategories(entries: readonly ChangelogEntry[]) {
  const present = new Set<ChangelogCategory>();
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
    { id: 'all' as const, label: 'Todas' },
    ...ordered.map((cat) => ({
      id: cat,
      label: CHANGELOG_CATEGORIES[cat]?.label || cat
    }))
  ];
}

function getCategoryOrder(cat: ChangelogCategory): number {
  const idx = CHANGELOG_CATEGORY_ORDER.indexOf(cat);
  return idx >= 0 ? idx : 99;
}

function getCategoryStyle(cat: ChangelogCategory) {
  switch (cat) {
    case 'breaking':
      return { bg: colors.dangerSoft, border: colors.dangerBorder, text: colors.dangerText };
    case 'feat':
      return { bg: colors.primarySoft, border: colors.primaryBorder, text: colors.primaryHover };
    case 'fix':
      return { bg: colors.warmupSoft, border: colors.warmupBorder, text: colors.warmup };
    case 'improve':
      return { bg: colors.dropsetSoft, border: colors.dropsetBorder, text: colors.dropset };
    case 'maintenance':
    default:
      return { bg: colors.bgSurfaceHover, border: colors.border, text: colors.textMuted };
  }
}

export function ChangelogScreen({ navigation, onBack }: ChangelogScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const updater = useAppUpdater();
  const searchRef = useRef<TextInput>(null);

  const [allExpanded, setAllExpanded] = useState(false);
  const [manualToggleMap, setManualToggleMap] = useState<Record<string, boolean>>({});

  const installedVersion = updater.currentVersion;
  const totalReleases = CHANGELOG_ENTRIES.length;
  const categories = useMemo(() => getAvailableFilterCategories(CHANGELOG_ENTRIES), []);
  const activeCategory = categories.some((c) => c.id === snap.ui.changelogCategory)
    ? snap.ui.changelogCategory
    : 'all';
  const query = snap.ui.changelogSearch || '';
  const hasActiveFilter = activeCategory !== 'all' || query.trim().length > 0;

  const filtered = useMemo(
    () => filterChangelogEntries(CHANGELOG_ENTRIES, { category: activeCategory, query }),
    [activeCategory, query]
  );

  const totalItems = useMemo(
    () => filtered.reduce((sum, entry) => sum + countChangelogItems(entry), 0),
    [filtered]
  );

  const handleBack = (): void => {
    if (onBack) onBack();
    else if (navigation) navigation.goBack();
  };

  const handleCategoryPress = (cat: 'all' | ChangelogCategory): void => {
    store.setUI({ changelogCategory: cat });
  };

  const handleSearchChange = (text: string): void => {
    store.setUI({ changelogSearch: text });
  };

  const handleToggleAll = (): void => {
    const next = !allExpanded;
    setAllExpanded(next);
    setManualToggleMap({});
  };

  const handleToggleEntry = (version: string, currentOpen: boolean): void => {
    setManualToggleMap((prev) => ({ ...prev, [version]: !currentOpen }));
  };

  const handleClearFilters = (): void => {
    setAllExpanded(false);
    setManualToggleMap({});
    store.setUI({ changelogCategory: 'all', changelogSearch: '' });
    searchRef.current?.focus();
  };

  const isEntryOpen = (version: string, index: number): boolean => {
    if (hasActiveFilter) return true;
    if (version in manualToggleMap) return manualToggleMap[version];
    return allExpanded || index < 2;
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={colors.text}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>Histórico de versões</Text>
          <Text style={[styles.headerSubtitle, styles.tabular]} numberOfLines={1}>
            Instalada: {formatInstalledVersion(installedVersion)} · {totalReleases}{' '}
            {totalReleases === 1 ? 'release' : 'releases'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) + 40 }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Card>
          <TextInput
            ref={searchRef}
            style={styles.searchInput}
            value={query}
            onChangeText={handleSearchChange}
            placeholder="Buscar versão, recurso ou correção..."
            placeholderTextColor={colors.textSubtle}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel="Buscar no histórico de versões"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => handleCategoryPress(cat.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.toolbar}>
            <Text style={[styles.resultCount, styles.tabular]}>
              {filtered.length === 0
                ? 'Nenhuma release encontrada'
                : `${filtered.length} ${filtered.length === 1 ? 'release' : 'releases'} · ${totalItems} ${totalItems === 1 ? 'mudança' : 'mudanças'}`}
            </Text>
            <Button
              title={allExpanded ? 'Recolher antigas' : 'Expandir todas'}
              variant="ghost"
              size="sm"
              disabled={filtered.length <= 2 || hasActiveFilter}
              onPress={handleToggleAll}
            />
          </View>
        </Card>

        {filtered.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nenhuma atualização encontrada</Text>
            <Text style={styles.emptyDesc}>
              Tente outro termo de busca ou remova o filtro de categoria.
            </Text>
            <Button
              title="Limpar filtros"
              variant="secondary"
              size="sm"
              onPress={handleClearFilters}
            />
          </Card>
        ) : (
          <View style={styles.entryList}>
            {filtered.map((entry, index) => {
              const isCurrent = isCurrentRelease(entry.version, installedVersion);
              const itemCount = countChangelogItems(entry);
              const changeLabel = itemCount === 1 ? '1 mudança' : `${itemCount} mudanças`;
              const open = isEntryOpen(entry.version, index);
              const sortedSections = [...(entry.sections || [])].sort(
                (a, b) => getCategoryOrder(a.category) - getCategoryOrder(b.category)
              );

              return (
                <Card
                  key={entry.version}
                  style={isCurrent ? styles.currentEntryCard : undefined}
                >
                  <TouchableOpacity
                    style={styles.entrySummary}
                    onPress={() => handleToggleEntry(entry.version, open)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                  >
                    <View style={styles.entryTop}>
                      <View style={styles.versionGroup}>
                        <Text style={[styles.versionText, styles.tabular]}>{entry.version}</Text>
                        {isCurrent ? <Badge label="Versão atual" variant="primary" /> : null}
                      </View>
                      <View style={styles.dateAndChevron}>
                        <Text style={[styles.dateText, styles.tabular]}>
                          {formatChangelogDate(entry.date)}
                        </Text>
                        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                          <Path
                            d={open ? 'M18 15L12 9L6 15' : 'M6 9L12 15L18 9'}
                            stroke={colors.textMuted}
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </View>
                    </View>

                    {entry.summary ? (
                      <Text style={styles.summaryText}>{entry.summary}</Text>
                    ) : null}

                    <View style={styles.entryMeta}>
                      <Text style={styles.metaText}>
                        {entry.previousVersion ? `Desde ${entry.previousVersion}` : 'Release inicial'}
                      </Text>
                      <Text style={styles.metaDot}>·</Text>
                      <Text style={[styles.metaText, styles.tabular]}>{changeLabel}</Text>
                    </View>
                  </TouchableOpacity>

                  {open ? (
                    <View style={styles.entryBody}>
                      {sortedSections.map((section) => {
                        const catMeta = CHANGELOG_CATEGORIES[section.category] || CHANGELOG_CATEGORIES.maintenance;
                        const catStyle = getCategoryStyle(section.category);
                        return (
                          <View key={section.category} style={styles.sectionBlock}>
                            <View style={styles.sectionHead}>
                              <View
                                style={[
                                  styles.catBadge,
                                  {
                                    backgroundColor: catStyle.bg,
                                    borderColor: catStyle.border
                                  }
                                ]}
                              >
                                <Text style={[styles.catBadgeText, { color: catStyle.text }]}>
                                  {catMeta.label}
                                </Text>
                              </View>
                              <Text style={[styles.sectionCount, styles.tabular]}>
                                {section.items.length}
                              </Text>
                            </View>

                            <View style={styles.itemList}>
                              {section.items.map((item, idx) => (
                                <View key={`${item.hash || 'nohash'}-${idx}`} style={styles.itemRow}>
                                  <Text style={styles.itemText}>
                                    {item.scope ? (
                                      <Text style={styles.itemScope}>{item.scope}: </Text>
                                    ) : null}
                                    {item.text}
                                  </Text>
                                  {item.hash ? (
                                    <Text style={[styles.hashText, styles.tabular]}>
                                      {item.hash}
                                    </Text>
                                  ) : null}
                                </View>
                              ))}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgElevated
  },
  iconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800'
  },
  headerSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2
  },
  content: {
    padding: spacing.xl,
    gap: spacing.md
  },
  searchInput: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
    marginBottom: spacing.md
  },
  chipsRow: {
    gap: spacing.sm,
    paddingBottom: spacing.sm
  },
  filterChip: {
    minHeight: TOUCH_TARGET - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  filterChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder
  },
  filterChipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600'
  },
  filterChipTextActive: {
    color: colors.primaryHover,
    fontWeight: '700'
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  resultCount: {
    color: colors.textMuted,
    fontSize: 12,
    flex: 1
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4
  },
  emptyDesc: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: spacing.lg
  },
  entryList: {
    gap: spacing.md
  },
  currentEntryCard: {
    borderColor: colors.primaryBorder
  },
  entrySummary: {
    minHeight: TOUCH_TARGET
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 6
  },
  versionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
    flex: 1
  },
  versionText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800'
  },
  dateAndChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dateText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600'
  },
  summaryText: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 6
  },
  entryMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  metaText: {
    color: colors.textSubtle,
    fontSize: 12
  },
  metaDot: {
    color: colors.textSubtle,
    fontSize: 12
  },
  entryBody: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md
  },
  sectionBlock: {
    gap: spacing.sm
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4
  },
  sectionCount: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700'
  },
  itemList: {
    gap: spacing.sm
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface
  },
  itemText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    flex: 1
  },
  itemScope: {
    color: colors.text,
    fontWeight: '700'
  },
  hashText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 2
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
});
