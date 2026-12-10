import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BUDGETS } from '@/api/domain/budget';
import {
  activeChips,
  activeFilterCount,
  BHK_OPTIONS,
  COMMERCIAL_OPTIONS,
  paramsFromFilters,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  TAB_OPTIONS,
} from '@/api/domain/listing';
import { Chip, ErrorState, Icon, OfflineBanner, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import type { FilterSection } from './FiltersSheet';
import { useListing, useLocalPool } from './listing-store';

export interface ListingToolbarProps {
  onOpenFilters: (section?: FilterSection) => void;
  onOpenSort: () => void;
}

/**
 * Sticky row under the search header (99acres-style): the Filters button with its badge, then
 * dropdown chips for Sort, Property type, Budget and BHK (or Commercial type). Each dropdown opens
 * the filters sheet on that one group.
 */
export function ListingToolbar({ onOpenFilters, onOpenSort }: ListingToolbarProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const filters = useListing((state) => state.filters);
  const locked = useListing((state) => state.locked);
  const activeCount = activeFilterCount(filters, locked);

  const typeLabel = filters.tab !== 'all' ? labelOf(TAB_OPTIONS, filters.tab) : undefined;
  const sortLabel = filters.sort !== 'relevance' ? labelOf(SORT_OPTIONS, filters.sort) : undefined;
  const budgetLabel = labelOf(BUDGETS, filters.budget);
  const commercial = filters.tab === 'commercial';
  const sizeLabel = commercial
    ? labelOf(COMMERCIAL_OPTIONS, filters.config)
    : labelOf(BHK_OPTIONS, filters.bhk);
  const sizeTitle = commercial ? t('listing.sections.commercial') : t('listing.bhk');

  const dropdown = (title: string, value: string | undefined, onPress: () => void, id: string) => (
    <Chip
      dropdown
      label={value ?? title}
      selected={Boolean(value)}
      accessibilityLabel={value ? `${title}: ${value}` : title}
      testID={`toolbar-${id}`}
      onPress={onPress}
    />
  );

  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderBottomColor: theme.colors.border,
        borderBottomWidth: theme.layout.hairline,
      }}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.row,
          {
            gap: theme.spacing.sm,
            paddingHorizontal: theme.layout.screenPadding,
            paddingVertical: theme.spacing.sm,
          },
        ]}
        accessibilityLabel={t('listing.filters')}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            activeCount ? t('listing.filtersActive', { count: activeCount }) : t('listing.filters')
          }
          onPress={() => onOpenFilters()}
          testID="toolbar-filters"
          // Same 32 dp height as the chips beside it; the touch area is extended to 48 dp
          hitSlop={{ top: theme.spacing.sm, bottom: theme.spacing.sm }}
          style={({ pressed }) => [
            styles.row,
            styles.center,
            {
              height: theme.spacing.xxxl,
              minWidth: theme.layout.minTouch,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radius.pill,
              borderColor: activeCount ? theme.colors.primary : theme.colors.borderStrong,
              borderWidth: theme.layout.hairline,
              backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
              gap: theme.spacing.xs,
            },
          ]}
        >
          <Icon name="options-outline" size={20} color="primary" />
          {activeCount ? (
            <View
              style={[
                styles.badge,
                styles.center,
                { backgroundColor: theme.colors.primary, borderRadius: theme.radius.pill },
              ]}
            >
              <Text variant="caption" color="onPrimary">
                {activeCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
        {dropdown(t('listing.sort'), sortLabel, onOpenSort, 'sort')}
        {dropdown(t('listing.sections.type'), typeLabel, () => onOpenFilters('type'), 'type')}
        {dropdown(
          t('listing.sections.budget'),
          budgetLabel,
          () => onOpenFilters('budget'),
          'budget',
        )}
        {dropdown(
          sizeTitle,
          sizeLabel,
          () => onOpenFilters(commercial ? 'commercial' : 'bhk'),
          commercial ? 'commercial' : 'bhk',
        )}
      </ScrollView>
    </View>
  );
}

const labelOf = <K extends string>(
  options: readonly { key: K; label: string }[],
  key: K | undefined,
): string | undefined => (key ? options.find((option) => option.key === key)?.label : undefined);

export interface ListingHeaderProps {
  total: number | undefined;
  /** What the results are, after the count: "Residential projects in Noida" */
  title: string;
  subtitle?: string;
  quickFilterCounts: Record<string, number> | undefined;
  onChanged: () => void;
  offline: boolean;
  /** Refresh failed (not offline) while results are shown */
  refreshError: unknown;
  onRetry: () => void;
}

/** Result count and title, locality and quick status chips, active filter chips, banners. */
export function ListingHeader({
  total,
  title,
  subtitle,
  quickFilterCounts,
  onChanged,
  offline,
  refreshError,
  onRetry,
}: ListingHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const filters = useListing((state) => state.filters);
  const setFilter = useListing((state) => state.setFilter);
  const clear = useListing((state) => state.clear);
  const base = useListing((state) => state.base);
  const locked = useListing((state) => state.locked);
  const pool = useLocalPool();
  const chips = activeChips(filters, locked);

  return (
    <View
      style={{
        gap: theme.spacing.md,
        paddingTop: theme.spacing.md,
        paddingBottom: theme.spacing.sm,
      }}
    >
      <View
        style={[styles.row, styles.wrap, { columnGap: theme.spacing.sm }]}
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        accessible
      >
        <Text variant="label" color="textMuted" style={styles.caps}>
          {total === undefined ? t('listing.counting') : t('listing.count', { count: total })}
        </Text>
        <View
          style={{
            width: theme.layout.hairline,
            height: theme.spacing.md,
            backgroundColor: theme.colors.borderStrong,
          }}
          importantForAccessibility="no"
        />
        <Text variant="label" color="textMuted" style={styles.flex} numberOfLines={2}>
          {subtitle ? `${title} ${subtitle}` : title}
        </Text>
      </View>

      {pool?.localities.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.sm }}
          accessibilityLabel={t('listing.sections.locality')}
          testID="locality-chips"
        >
          {pool.localities.map((option) => (
            <Chip
              key={option.name}
              label={`${option.name} · ${option.count}`}
              accessibilityLabel={t('listing.localityChip', {
                locality: option.name,
                count: option.count,
              })}
              selected={filters.locality === option.name}
              testID={`locality-${option.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              onPress={() => {
                setFilter('locality', filters.locality === option.name ? undefined : option.name);
                onChanged();
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: theme.spacing.sm }}
        accessibilityLabel={t('listing.sections.status')}
      >
        {STATUS_OPTIONS.map((option) => {
          const count = quickFilterCounts?.[option.key];
          // The website hides quick filters with no matching projects
          if (count === 0 && filters.status !== option.key) return null;
          return (
            <Chip
              key={option.key}
              label={count === undefined ? option.label : `${option.label} · ${count}`}
              selected={filters.status === option.key}
              onPress={() => {
                setFilter('status', filters.status === option.key ? undefined : option.key);
                onChanged();
              }}
            />
          );
        })}
      </ScrollView>

      {chips.length ? (
        <View style={[styles.chips, { gap: theme.spacing.sm }]}>
          {chips.map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              onRemove={() => {
                setFilter(chip.key, undefined);
                onChanged();
              }}
            />
          ))}
          {chips.length > 1 &&
          JSON.stringify(paramsFromFilters(filters)) !== JSON.stringify(paramsFromFilters(base)) ? (
            <Chip
              label={t('listing.clearAll')}
              icon="close-circle-outline"
              onPress={() => {
                clear();
                onChanged();
              }}
            />
          ) : null}
        </View>
      ) : null}

      {offline ? (
        <OfflineBanner
          message={t('listing.offline')}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
        />
      ) : refreshError ? (
        <ErrorState compact error={refreshError} onRetry={onRetry} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  wrap: { flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  caps: { textTransform: 'uppercase' },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
